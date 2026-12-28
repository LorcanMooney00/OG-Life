import { albumBinding } from '../../lib/bindings'
import {
  backMesh,
  coverMesh,
  EDGE,
  insetMesh,
  pagesMesh,
  spineMesh,
  type Volume,
} from '../book'
import { shelved, type Room } from '../bookcase'
import { place, type Matrix, type Point } from '../geometry'
import { EDGES, LEATHER, PAPER, PLAIN } from '../kinds'
import type { Pictures } from '../pictures'
import type { Item, Picture } from '../item'
import type { Renderer } from '../renderer'
import { matters } from '../sight'
import { ALBUM } from './artwork'
import { albumShape, windowOf } from './cover'

/** How far it leans back, in degrees, and comes forward when it is chosen. */
const LEAN = -7
const { thick, tall, wide } = albumBinding

/** The picture album on the lowest shelf, with its cover to the reader. */
export class Album {
  private renderer: Renderer
  private pictures: Pictures
  private room: Room | null = null
  private volume!: Volume
  /** Everything about it that is not made yet. */
  private todo: (() => void)[] = []

  constructor(renderer: Renderer, pictures: Pictures) {
    this.renderer = renderer
    this.pictures = pictures
  }

  arrange(room: Room) {
    this.room = room
    this.volume = shelved(thick * room.k, tall * room.k, wide * room.k)
    this.todo = [() => this.shape(), () => this.leather(), () => this.photo()]
  }

  private leather() {
    const { album, look } = this.pictures
    return {
      spine: album.spine(look),
      cover: album.cover(look, albumShape, 'shelf'),
    }
  }
  private photo() {
    return this.pictures.album.photo()
  }
  private shape() {
    const { renderer, volume } = this
    const inset = windowOf(albumShape)
    renderer.solid('spine' + ALBUM, spineMesh(volume))
    renderer.solid('cover' + ALBUM, coverMesh(volume))
    renderer.solid('back' + ALBUM, backMesh(volume))
    renderer.solid('pages' + ALBUM, pagesMesh(volume))
    renderer.solid('photo' + ALBUM, insetMesh(volume, inset, 0.3))
  }

  /** Another week is on its cover. */
  change() {
    this.todo.push(() => this.photo())
  }

  /** Makes the next part of it, and says whether there was one to make. */
  prepare() {
    const next = this.todo.shift()
    next?.()
    return !!next
  }

  /** All of it, moved by `model`, `lift` of the way out of its place, with its leaves in
   * such `bundles`. */
  items(model: Matrix, lift: number, bundles: number): Item[] {
    if (!this.shows(model)) return []
    while (this.prepare());
    const { position, turnX } = this.standing(this.volume, 1, lift)
    const at = position.map((n, axis) => n + model[12 + axis]) as Point
    const there = place(at, 1, 0, turnX)
    const { cloth } = this.pictures.look.covers[ALBUM]
    const { spine, cover } = this.leather()
    const photo = this.photo()
    const part = (name: string, kind: number, art?: Picture): Item => ({
      solid: this.renderer.saved(name + ALBUM),
      model: there,
      ...{ kind, art, warmth: lift },
      colour: kind === EDGES ? EDGE : cloth,
      grainScale: kind === EDGES ? bundles : undefined,
    })
    return [
      part('spine', LEATHER, spine),
      part('cover', LEATHER, cover),
      part('back', PLAIN),
      part('pages', EDGES),
      ...(photo ? [part('photo', PAPER, photo)] : []),
    ]
  }

  private shows(model: Matrix) {
    const { album, k } = this.room!
    const [x, low] = album
    const half = (wide / 2) * k
    return matters(this.renderer, model, this.room!, {
      ...{ left: x - half, right: x + half },
      ...{ low, high: low + 1.1 * tall * k },
    })
  }

  /** Where its middle is, `lift` of the way out of its place. */
  standing(volume: Volume, scale: number, lift: number) {
    const { album, k } = this.room!
    const lean = LEAN * (1 - 0.6 * lift)
    const a = (-lean * Math.PI) / 180
    const [half, deep] = [
      (volume.height / 2 + volume.lip) * scale,
      (volume.thick + volume.board) * scale,
    ]
    return {
      position: [
        album[0],
        // Its lower edge at the back is what it stands on.
        album[1] + half * Math.cos(a) + deep * Math.sin(a) + 10 * k * lift,
        album[2] + 40 * k * lift,
      ] as Point,
      turnX: lean,
    }
  }
}
