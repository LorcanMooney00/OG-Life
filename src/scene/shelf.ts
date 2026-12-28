import { albumBinding, bindings } from '../lib/bindings'
import { indexOf } from '../lib/addresses'
import { volumes } from '../lib/notebooks'
import { Album } from './album/album'
import { ALBUM } from './album/artwork'
import { EDGE, spineDepth, type Volume } from './book'
import { buildBookcase, shelved, type Room } from './bookcase'
import { Parts } from './bookcase/parts'
import { Gallery } from './bricks/gallery'
import { clamp, mix, smooth } from './easing'
import { rayOf } from './eyes'
import { FURTHER } from './around'
import type { Free, Gaze, Way } from './gaze'
import { BRASS, EDGES, LEATHER, PAPER, PLAIN, WOOD } from './kinds'
import {
  besideBoard,
  lookedAt,
  lookingDown,
  middleOf,
  nearestTo,
  offFrom,
  seenFrom,
  seesPast,
  usualOf,
  viewFrom,
  type Sides,
} from './view'
import { along, atShelf, eyesFor, type View } from './walk'
import { JAR } from './things/jar'
import { Things } from './things/things'
import { place, type Matrix, type Point } from './geometry'
import { between, EVENING, type Evening } from './light/lamp'
import { beside } from './light/occlusion'
import type { Pictures } from './pictures'
import { onBookcase } from './room/shelfLight'
import { onWall } from './onWall'
import { isClear, type Item } from './item'
import type { Light } from './stage'
import type { Renderer } from './renderer'
import { Wall } from './wall'

type Box = { left: number; top: number; width: number; height: number }
export type ShelfSpots = { books: Box[]; jar: Box; card: Box; album: Box }

const BOARD = indexOf('home')

/**
 * The pool of lamplight on the books: how far across and up from the middle of
 * the shelf it is, and how wide. It comes up from a small one, low down, as the
 * shelf arrives. Sizes are for a 390-wide shelf.
 */
const POOL: Point = [-15, 195, 480]
const POOL_FIRST: Point = [-45, 130, 210]
/** The same on the shelf below, from there up, and how much less tall it is. */
const POOL_BELOW = 130
const SQUAT_BELOW = 0.5
/** The pool is flat, so the boards above and below the books stay dark. The lamp
 * is large, so that a book grows only a little brighter close to it, and hangs
 * lower than over the desk, so it gets in behind the books. */
export const SHELF: Evening = {
  ...EVENING,
  lean: [0.09, -0.29, 0.15],
  large: 1,
  squat: 1,
}
/** How much further across it reaches for all that a wide screen shows more. */
const REACH = 0.2
/** How much wider it gets for a reader who is twice as far away, on the way to the
 * board. From there one sees the bookcase as a whole, in the light of the room. */
const WIDER = 1
/** The light of the room is there by the time that all of the bookcase is in sight. That is
 * on the way to the board, or once somebody has it this large. */
const SOONER = 2.5
const SMALL = 0.52
/** From this size on one can look down on the books. */
const LEAFY = 1.35
/** How bright it is, at first and in the end. */
const LIGHT_FIRST = 0.4
const SHELF_LIGHT = 1.38
/** How much of the lamp gets round a book that is all the way out of the row. */
const ROUND = 0.5
/** How far in front of its place the shelf sets out from. */
export const CLOSER = 260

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

  /** Where in the bookcase the lamp is, which goes back to the books with a reader
   * who turns to the board. */
  private looking() {
    const { at, off } = this.gaze
    const left = 1 - along(this.wall.turned)
    const { look, ...rest } = lookingDown(this.room!.rows, at[1] * left)
    return { ...rest, look: look - off[1] * left }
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
    const { deck, books, k } = this.room!
    const lift = this.raised[i]
    if (i === ALBUM)
      return { ...this.album.standing(volume, scale, lift), turnY: 0 }
    const deep = volume.width / 2 + 1 + spineDepth(volume)
    return {
      position: [
        books[i].x + (volume.thick / 2) * scale,
        deck + (bindings[i].tall * k) / 2 + 15 * k * lift,
        books[i].z - deep * scale + 58 * k * lift,
      ] as Point,
      turnX: 2.5 * lift,
      turnY: 90,
    }
  }

  /**
   * All there is to draw, moved by `model`. The book at `skip` is left out, as
   * `opening` draws that one, and `pull` is how far it is out of the row.
   */
  items(model: Matrix, skip = -1, pull = 0): Item[] {
    const { deck, k, stout, top } = this.room!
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
    bindings.forEach(({ thick, tall }, i) => {
      if (i === skip) return
      const { cloth } = this.pictures.look.covers[i]
      const volume = shelved(thick * stout, tall * k)
      const { position, turnX } = this.standing(i, volume, 1)
      const at = place(
        position.map((n, axis) => n + shift[axis]) as Point,
        1,
        90,
        turnX,
      )
      const crowd = beside(this.room!, this.raised, i, shift, skip, pull)
      // The further out a book is, the more light gets round it to the ones on
      // its right, or its shadow would come over a title like a shutter.
      const out = this.raised.map((n, j) =>
        j === skip ? (n + pull) / 2 : n / 2,
      )
      const shelter =
        ROUND * Math.max(0, ...out.slice(0, i)) * (1 - this.raised[i])
      // The shade between the books stays as it is, which `shelter` would thin.
      crowd[11] /= 1 - shelter
      items.push(
        {
          solid: get('spine' + i),
          model: at,
          kind: LEATHER,
          colour: cloth,
          art: this.pictures.spineOf(i),
          warmth: this.raised[i],
          shelter,
          crowd,
        },
        ...['cover', 'back'].map((part) => ({
          solid: get(part + i),
          model: at,
          kind: PLAIN,
          colour: cloth,
          shelter,
          crowd,
        })),
        {
          solid: get('pages' + i),
          model: at,
          kind: EDGES,
          colour: EDGE,
          grainScale: this.bundles,
        },
      )
    })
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
    const own = this.ownLight(entrance, moved)
    const far = this.away()
    return far && plan ? between(own, onBookcase(plan, moved), far) : own
  }
  /** How much of the way it is to where one sees all of the bookcase in that of the room. */
  private away() {
    const small = (FURTHER - 1 / this.seen().far) / (FURTHER - SMALL)
    const turned = along(this.wall.turned) * SOONER
    return Math.max(smooth(clamp(small)), Math.min(1, turned))
  }

  /** The lamp over the books, which comes up as the shelf arrives. */
  private ownLight(entrance: number, [, , z]: Point): Light {
    const { k } = this.room!
    const { look, shelf, below } = this.looking()
    // A little behind the shelf itself, as a lamp takes a moment to warm.
    const up = entrance * entrance
    const [x, y, wide] = POOL.map((n, i) => mix(POOL_FIRST[i], n, up) * k)
    const across = this.renderer.width / (POOL[2] * k)
    const reach = 1 + REACH * Math.max(0, across - 1)
    const further = viewFrom(this.room!, this.gaze.at)[2] - z
    const wider = 1 + (WIDER * Math.max(0, further)) / this.renderer.eye
    return {
      depth: -CLOSER * k * (1 - entrance) - z,
      // It goes along to wherever the reader looks.
      pool: [
        x,
        shelf + mix(y, POOL_BELOW * k, below) + look,
        wide * reach * wider,
      ],
      evening: {
        ...SHELF,
        squat: mix(SHELF.squat, SQUAT_BELOW, below) * reach,
        outside: SHELF.outside * reach * reach,
      },
      settle: 0,
      dim: mix(LIGHT_FIRST, SHELF_LIGHT, up),
    }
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

  /** The same for the buttons over the books, which are as the reader starts. */
  viewOnPage() {
    const [x, y, z] = this.view()
    const { renderer } = this
    const { aside, eye, height, lens, low, turned, width } = renderer
    if (turned) {
      // They are moved from the middle of the screen.
      const spot = { left: width / 2, top: height / 2 }
      return onWall(renderer, [x, y, z], [1, 0, 0], { spot, zoom: 1 }).moves
    }
    const near = (eye * lens) / (eye - z)
    const moved = `scale(${near}) translate(${x}px, ${-y}px)`
    return aside || low ? `translate(${-aside}px, ${-low}px) ${moved}` : moved
  }

  /** Where each book and the card are on screen, for the buttons over them. */
  spots(): ShelfSpots {
    const { deck, gap, k, stout, books, jar, top, album, back, rows } =
      this.room!
    const { wide, tall } = albumBinding
    const { eye, width, height } = this.renderer
    // The album is only looked at from its own shelf, and it stands further away.
    const near = (eye + back) / (eye + back - album[2])
    const { look } = rows[2]
    const box = (x: number, y: number, w: number, h: number, z: number) => {
      const [left, upper] = this.renderer.project([x - w / 2, y + h, z])
      const [right, lower] = this.renderer.project([x + w / 2, y, z])
      return {
        left,
        top: upper,
        width: right - left,
        height: lower - upper,
      }
    }
    return {
      books: bindings.map(({ thick, tall }, i) =>
        box(books[i].x, deck, thick * stout + gap, tall * k, books[i].z),
      ),
      jar: box(
        jar.at[0],
        deck,
        JAR.wide * stout + gap,
        JAR.high * stout,
        jar.at[2],
      ),
      card: box(0, top - 22 * k, 164 * k, 64 * k, 43 * k),
      album: {
        left: width / 2 + near * (album[0] - (wide * k) / 2),
        top: height / 2 + look - near * (album[1] + tall * k + look),
        width: near * wide * k,
        height: near * tall * k,
      },
    }
  }
}
