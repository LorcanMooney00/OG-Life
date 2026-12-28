import { indexOf } from '../lib/addresses'
import { volumes } from '../lib/notebooks'
import { Album } from './album/album'
import { ALBUM } from './album/artwork'
import type { Volume } from './book'
import { bookLamp } from './bookLamp'
import { buildBookcase, type Room } from './bookcase'
import { Parts } from './bookcase/parts'
import { Gallery } from './bricks/gallery'
import { clamp, smooth } from './easing'
import { rayOf } from './eyes'
import { FURTHER } from './around'
import type { Free, Gaze, Way } from './gaze'
import { BRASS, PAPER, PLAIN, WOOD } from './kinds'
import {
  besideBoard,
  CLOSER,
  lookedAt,
  middleOf,
  nearestTo,
  offFrom,
  seenFrom,
  seesPast,
  usualOf,
  type Sides,
} from './view'
import { along, atShelf, eyesFor, type View } from './walk'
import { Things } from './things/things'
import { place, type Matrix, type Point } from './geometry'
import { between } from './light/lamp'
import type { Pictures } from './pictures'
import { onBookcase } from './room/shelfLight'
import { inRow, rowOfBooks } from './row'
import { isClear, type Item } from './item'
import type { Renderer } from './renderer'
import type { Light } from './stage'
import { Wall } from './wall'

const BOARD = indexOf('home')

/** The light of the room is there by the time that all of the bookcase is in sight. That is
 * on the way to the board, or once somebody has it this large. */
const SOONER = 2.5
const SMALL = 0.52
/** From this size on one can look down on the books. */
const LEAFY = 1.35

/** The bookcase as it looks right now, with the books standing in it. */
export class Shelf {
  room: Room | null = null
  readonly gaze: Gaze
  /** How far each book is lifted out of the row, from 0 to 1, and the album. */
  raised = volumes.map(() => 0)
  readonly gallery: Gallery
  readonly things: Things
  readonly album: Album
  readonly wall: Wall
  /** The edges of what there is to see of the shelves as usual, and of the bookcase. */
  sides!: Record<'usual' | 'whole', Sides>
  private parts: Parts
  private renderer: Renderer
  private pictures: Pictures
  /** What they had in front of them when that was last worked out, and for which gaze. */
  private had?: Free & {
    room: Room | null
    view: View
  }

  constructor(renderer: Renderer, pictures: Pictures, gaze: Gaze) {
    this.gaze = gaze
    this.gallery = new Gallery(renderer, pictures.tones)
    this.album = new Album(renderer, pictures)
    this.things = new Things(renderer, pictures.tones)
    this.wall = new Wall(renderer)
    this.wall.inked.come = () => this.things.come()
    this.parts = new Parts(renderer)
    this.renderer = renderer
    this.pictures = pictures
  }

  build() {
    this.room = buildBookcase(this.renderer)
    const { end, crown, foot } = this.room
    const whole = { left: -end, right: end, top: crown, foot }
    this.sides = { usual: usualOf(this.room, this.renderer), whole }
    this.gaze.fit(this.room.k)
    this.parts.arrange(this.room)
    this.gallery.arrange(this.room)
    this.things.arrange(this.room)
    this.album.arrange(this.room)
    this.wall.furnish(this.room)
    this.pictures.dress(this.pictures.look, this.room.stout / this.room.k)
  }

  /** Makes one more of the things that were not in sight so far, if any. */
  prepare() {
    return (
      this.gallery.prepare() ||
      this.things.prepare() ||
      this.album.prepare() ||
      this.parts.prepare()
    )
  }

  /** What the reader has in front of them on the shelves, and from how far away. Much of
   * each picture goes by that, so it is worked out once for as long as they look there. */
  seen(): Readonly<View> {
    const { had, renderer, room } = this
    const { at, off, size, overall } = this.gaze
    const isSame = had?.at === at && had.off === off && had.size === size
    if (isSame && had.overall === overall && had.room === room) return had.view
    const view = seenFrom(room!, this.gaze, renderer.eye)
    this.had = { at, off, size, overall, room, view }
    return view
  }
  /** The same for one of the usual places. */
  from(at: Way) {
    const usual = { at, off: [0, 0], size: 1 } as const
    return seenFrom(this.room!, usual, this.renderer.eye)
  }
  /** What stands in the middle of the view, more or less, and the middle of any place. */
  lookedAt() {
    return lookedAt(this.room!, this.seen(), this.renderer)
  }
  middleOf(at: Way) {
    return middleOf(this.room!, at)
  }
  /** Has it like that, until somebody goes somewhere on the shelves. That may begin at one
   * of the usual places close by, which it is as good as at. */
  hold(view: View, near?: Way) {
    const { gaze, renderer, room } = this
    const { eye } = renderer
    if (near) gaze.hold(offFrom(room!, view, near, eye), true)
    else gaze.hold(nearestTo(room!, view, eye))
  }

  /** How all of it is moved by where the reader looks: across, up, and back. The renderer is
   * told how they look from there. */
  view(): Point {
    const { renderer, wall } = this
    const { at, ...aim } = atShelf(
      ...([this.seen(), renderer, wall.plan, wall.whole] as const),
    )
    return wall.view(eyesFor(at, renderer.eye), aim)
  }

  /** How much the leaves of a book look like the bundles that they fall into. Nobody sees
   * them from above but from so close by that each is on its own. */
  get bundles() {
    return 1 - clamp((1 / this.seen().far - 1) / (LEAFY - 1))
  }

  /** How small somebody has it who sees the board beside it, if there is one. */
  besideBoard() {
    const { plan } = this.wall
    return plan && besideBoard(plan, this.renderer)
  }
  /** Whether the reader sees anything past those. */
  private seesPast(which: 'usual' | 'whole') {
    if (this.wall.place !== 'books') return true
    return seesPast(this.sides[which], this.seen(), this.renderer)
  }

  /** The column and the shelf that a spot on the screen belongs to, if any. */
  whereIs(left: number, top: number): Way | undefined {
    const { side, half, tall, k, rows } = this.room!
    const { renderer } = this
    const [x, y, z] = this.view()
    const ray = rayOf(renderer, [left, top])
    if (ray[2] >= 0) return
    const far = (renderer.eye - z + 100 * k) / -ray[2]
    const across = ray[0] * far - x
    const up = ray[1] * far - y
    const down = rows.findIndex((row) => up > row.y - 36 * k)
    // The bare wall over the lower shelves.
    if (down > 0 && up > rows[down].y + tall) return
    const beside = Math.abs(across) > side - half - 24 * k
    return [beside ? Math.sign(across) : 0, down < 0 ? rows.length - 1 : down]
  }

  /** Where somebody who looked straight at the shelves would have what is at that spot of the
   * screen. */
  straight([left, top]: [number, number]): [number, number] {
    const { renderer, wall } = this
    if (!renderer.turned || !wall.plan) return [left, top]
    const { eye, height, width } = renderer
    const [across, up, back] = this.view()
    const ray = rayOf(renderer, [left, top])
    // Nothing of the shelves is past the corner.
    const corner = wall.plan.corner / wall.plan.size
    const far = ray[2] < 0 ? (eye - back) / -ray[2] : Infinity
    const beside = ray[0] > 0 ? (corner + across) / ray[0] : Infinity
    const by = Math.min(far, beside)
    const { x, y, far: seen } = this.seen()
    return [
      width / 2 + (by * ray[0] - across - x) / seen,
      height / 2 - (by * ray[1] - up - y) / seen,
    ]
  }

  /** Stands a book on the shelf with its spine facing out, and the album not. */
  standing(i: number, volume: Volume, scale: number) {
    const lift = this.raised[i]
    if (i === ALBUM)
      return { ...this.album.standing(volume, scale, lift), turnY: 0 }
    return inRow(this.room!, i, volume, scale, lift)
  }

  /**
   * All there is to draw, moved by `model`. The book at `skip` is left out, as
   * `opening` draws that one, and `pull` is how far it is out of the row.
   */
  items(model: Matrix, skip = -1, pull = 0): Item[] {
    const { deck, k, top } = this.room!
    const get = (name: string) => this.renderer.saved(name)
    const shift: Point = [model[12], model[13], model[14]]
    // From further away more of the bookcase is in sight than from the books.
    const isBack = this.seesPast('usual')
    const [boards, planks] = this.parts.boards(isBack)
    const items: Item[] = [
      {
        solid: boards,
        model,
        kind: WOOD,
        art: this.pictures.wood,
        varnish: [
          [0, deck, 0],
          [0, 1, 0],
        ],
      },
      {
        solid: planks,
        model,
        kind: WOOD,
        art: this.pictures.wood,
        colour: '#e6cdbb',
        // Hardly varnished, or the lamp would shine in it beside the books.
        grainScale: 0.3,
      },
      { solid: get('brass'), model, kind: BRASS, colour: '#a8927a' },
      {
        solid: get('pot'),
        model,
        kind: PLAIN,
        colour: '#b9b19d',
        grainScale: 0,
      },
      {
        solid: get('card'),
        model: place(
          [shift[0], top + 10 * k + shift[1], 43 * k + shift[2]],
          1,
          0,
          0,
          1.5,
        ),
        kind: PAPER,
        art: this.pictures.card,
        back: this.pictures.card,
      },
    ]
    const { bundles, pictures, raised, renderer, room } = this
    const row = { room: room!, renderer, pictures, raised, bundles }
    items.push(...rowOfBooks(row, shift, skip, pull))
    const { wood } = this.pictures
    items.push(...this.parts.items(model, wood, isBack, this.away()))
    this.things.lifted = this.raised[BOARD]
    items.push(...this.things.items(model, wood, isBack))
    items.push(...this.gallery.items(model))
    if (skip !== ALBUM)
      items.push(...this.album.items(model, this.raised[ALBUM], this.bundles))
    return items.sort((a, b) => Number(isClear(a)) - Number(isClear(b)))
  }

  /** The light it is in, `moved` like that: that of the lamp over the books, and of the one
   * in the room for a reader who has stepped back. */
  light(entrance = 1, moved = this.view()): Light {
    const { plan } = this.wall
    const { gaze, renderer, room } = this
    const seen = { room: room!, renderer, gaze, turned: this.wall.turned }
    const own = bookLamp(seen, entrance, moved)
    const far = this.away()
    return far && plan ? between(own, onBookcase(plan, moved), far) : own
  }
  /** How much of the way it is to where one sees all of the bookcase in that of the room. */
  private away() {
    const small = (FURTHER - 1 / this.seen().far) / (FURTHER - SMALL)
    const turned = along(this.wall.turned) * SOONER
    return Math.max(smooth(clamp(small)), Math.min(1, turned))
  }

  paint(entrance: number) {
    const view = this.view()
    const [x, y, z] = view
    const closer = CLOSER * this.room!.k * (1 - entrance)
    const moved: Point = [x, y, z + closer]
    const room = this.around(moved)
    const isSeen = this.wall.follow(view, !!room)
    if (!isSeen) this.things.ball = null
    this.renderer.draw(
      isSeen ? this.items(place(moved)) : [],
      this.pictures.grain,
      this.light(entrance, view),
      room,
      this.renderer,
    )
  }
  /** The room, with the bookcase moved like that, if any of it is in sight. */
  around(moved: Point) {
    return this.seesPast('whole') ? this.wall.around(moved) : undefined
  }
}
