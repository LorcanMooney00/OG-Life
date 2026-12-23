import { bindings } from '../lib/bindings'
import type { Look } from '../lib/notebooks'
import {
  cardArt,
  coverArt,
  handFont,
  pageArt,
  spineArt,
  type Stock,
} from './art'
import {
  backMesh,
  coverMesh,
  leafMesh,
  liningMesh,
  pagesMesh,
  spineDepth,
  spineMesh,
  type Volume,
} from './book'
import { apply, Mesh, place, type Matrix, type Point } from './geometry'
import { deskMesh } from './light/noise'
import { beside, nestle, resting } from './light/occlusion'
import { Renderer, type Item, type Picture } from './renderer'
import { BRASS, EDGES, LEATHER, PAPER, PLAIN, WINDOW, WOOD } from './shaders'

type Room = {
  k: number
  gap: number
  deck: number
  top: number
  books: { x: number; z: number }[]
}
type Box = { left: number; top: number; width: number; height: number }
export type ShelfSpots = { books: Box[]; card: Box }

const BOARD = 6
const LIP = 9
const THICK = 26
const LEAVES = 4
/** Stretches the whole opening evenly. Higher is slower. */
const PACE = 1.4
/** The shelf sits further from the page's calibrated light. */
const SHELF_LIGHT = 1.6
const EDGE = '#e3d3b0'

let library: Library | null = null
let renderer: Renderer | null = null
let loading: Promise<Library | null> | null = null
let look: Look | null = null

/** Binds the books with someone's own names, cloth, handwriting and paper. */
export function dressLibrary(next: Look) {
  look = next
  void document.fonts.load('400 20px ' + handFont(next.hand))
  readyLibrary()?.dress(next)
}

function image(src: string) {
  const el = new Image()
  el.src = src
  return el.decode().then(() => el)
}

/** Shaders take a while to build, so they start before the artwork is here. */
async function startRenderer() {
  // Let the page appear first.
  await new Promise((done) => setTimeout(done))
  return (renderer = new Renderer(
    matchMedia('(pointer: coarse), (max-width: 680px)').matches,
  ))
}

/** Null when this device cannot draw the books. The app works without them. */
export function prepareLibrary() {
  // Everything on it is gone, so start again, even if it had yet to finish.
  if (renderer?.lost) {
    renderer.canvas.remove()
    renderer = null
    library = null
    loading = null
  }
  const fonts = [
    '500 20px Literata',
    '600 20px Literata',
    '600 20px "Source Sans 3"',
    '400 20px Kalam',
    '700 20px Kalam',
  ]
  loading ??= Promise.all([
    startRenderer(),
    image('/walnut.webp'),
    image('/leather.webp'),
    Promise.all(fonts.map((font) => document.fonts.load(font))),
  ])
    .then(async ([renderer, wood, grain]) => {
      // Asked any sooner, Safari would hold the page until every shader is
      // built, and the pictures above could not arrive in the meantime.
      await renderer.canCarve()
      const made = new Library(look!, renderer, wood, grain)
      await renderer.ready()
      // Someone may have renamed a book in the meantime.
      made.dress(look!)
      return (library = made)
    })
    .catch((error) => {
      console.warn('Book artwork is unavailable', error)
      return null
    })
  return loading
}

export function readyLibrary() {
  return library && !library.renderer.lost ? library : null
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
// Rounding can end this a hair above 1. The root of `1 - zoom` is then no
// number, and the whole picture went black just as the last leaf lifted.
export const smooth = (t: number) =>
  Math.min(1, t * t * t * (t * (6 * t - 15) + 10))
const out = (t: number) => 1 - Math.pow(1 - t, 3)

class Library {
  readonly renderer: Renderer
  private wood: Picture
  private grain: Picture
  private card: Picture
  private spines: { name: string; art: Picture }[]
  private cover: { key: string; art: Picture } | null = null
  private pages: { key: string; title: Picture; ruled: Picture } | null = null
  private room: Room | null = null
  private raised = bindings.map(() => 0)
  private target = -1
  /** How far the shelf has arrived, from 0 to 1, and how fast it is moving. */
  private shown = 0
  private speed = 0
  private frame = 0
  private vanish?: Animation
  /** Set when a book is chosen from the shelf, so it is the one that moves. */
  picked = false
  /** Whether an opening book still hides the page beneath it. */
  covering = false
  private still = false
  private look: Look

  constructor(
    look: Look,
    renderer: Renderer,
    wood: HTMLImageElement,
    grain: HTMLImageElement,
  ) {
    this.look = look
    this.renderer = renderer
    this.wood = this.renderer.picture(wood, 'wood')
    this.grain = this.renderer.picture(grain, 'grain')
    this.card = this.renderer.picture(cardArt())
    this.spines = look.covers.map(({ name }, i) => ({
      name,
      art: this.renderer.picture(spineArt(i, name), 'foil'),
    }))
  }

  dress(look: Look) {
    this.look = look
    look.covers.forEach(({ name }, i) => {
      if (this.spines[i].name === name) return
      this.renderer.drop(this.spines[i].art)
      this.spines[i] = {
        name,
        art: this.renderer.picture(spineArt(i, name), 'foil'),
      }
    })
  }

  private mount(host: HTMLElement) {
    const { canvas } = this.renderer
    this.vanish?.cancel()
    if (canvas.parentElement !== host) host.prepend(canvas)
    canvas.style.opacity = ''
    const { width, height } = host.getBoundingClientRect()
    if (!width || !height) return false
    if (width !== this.renderer.width || height !== this.renderer.height) {
      this.renderer.resize(width, height)
      this.build()
    }
    return true
  }

  /** The bookcase never moves on its own, so it is only built once per size. */
  private build() {
    const { width, height } = this.renderer
    const k = Math.min(width / 372, height / 800)
    const deck = -height * 0.215
    const top = deck + 498 * k
    // Short screens draw thin books, so leave room to tap between them.
    const gap = Math.max(3.5 * k, Math.min(14, 36 - 45 * k))
    const total =
      bindings.reduce((sum, b) => sum + b.thick * k, 0) +
      gap * (bindings.length - 1)
    let x = -total / 2
    const books = bindings.map(({ thick }, i) => {
      const spot = { x: x + (thick * k) / 2, z: [0, -5, 3, -7, -1, -4][i] * k }
      x += thick * k + gap
      return spot
    })
    this.room = { k, gap, deck, top, books }

    const back = -300 * k
    const front = 40 * k
    const half = width * 1.1 + 200
    const low = -height * 0.5 - 150 * k
    const bay = Math.max(430 * k, total / 2 + 90 * k)
    const grain = 760 * k
    const frame = new Mesh()
      .box(
        [-half, deck - 36 * k, back],
        [half, deck, front],
        3 * k,
        grain,
        0.13,
      )
      .box([-half, top, back], [half, top + 40 * k, front], 3 * k, grain, 0.57)
      .box(
        [-half, top + 40 * k, back],
        [half, height, front - 16 * k],
        3 * k,
        grain,
        0.31,
      )
      .box([-half, low - 90 * k, back], [half, low, front], 3 * k, grain, 0.71)
    for (const side of [-1, 1])
      frame.box(
        [side * bay - 19 * k, low, back],
        [side * bay + 19 * k, top, front - 6 * k],
        3 * k,
        grain,
        side * 0.23,
      )

    const wall = new Mesh()
    const plank = 118 * k
    const count = Math.ceil(half / plank)
    for (let i = -count; i < count; i++)
      wall.box(
        [i * plank + 0.8 * k, low, back - 12 * k],
        [(i + 1) * plank - 0.8 * k, top, back],
        2.4 * k,
        grain * 0.8,
        i * 0.538,
      )

    const brass = new Mesh()
    for (const side of [-1, 1]) {
      const at = side * (total / 2 + 9 * k)
      brass.box(
        [at - 3.5 * k, deck, -150 * k],
        [at + 3.5 * k, deck + 178 * k, -8 * k],
        2 * k,
        grain,
      )
      const foot = [at, at + side * 62 * k].sort((a, b) => a - b)
      if (width > 700)
        brass.box(
          [foot[0], deck, -150 * k],
          [foot[1], deck + 6 * k, -8 * k],
          2 * k,
          grain,
        )
    }

    const pot = new Mesh()
    if (width > 700)
      pot.lathe(
        (
          [
            [0, 0],
            [38, 0],
            [43, 4],
            [58, 34],
            [66, 68],
            [64, 100],
            [50, 130],
            [31, 150],
            [24, 162],
            [23, 178],
            [29, 190],
            [31, 193],
            [28, 195],
            [21, 184],
            [19, 160],
            [0, 150],
          ] as [number, number][]
        ).flatMap(([r, h], i, all) => {
          // Round off the corners between the measured points.
          const [r0, h0] = all[Math.max(0, i - 1)]
          const [r2, h2] = all[Math.min(all.length - 1, i + 1)]
          const [r3, h3] = all[Math.min(all.length - 1, i + 2)]
          return [0, 0.25, 0.5, 0.75].map((t): [number, number] => {
            const curve = (a: number, b: number, c: number, d: number) =>
              b +
              0.5 *
                t *
                (c -
                  a +
                  t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
            return [
              Math.max(0, curve(r0, r, r2, r3)) * k,
              curve(h0, h, h2, h3) * k,
            ]
          })
        }),
        total / 2 + 158 * k,
        deck,
        -110 * k,
        72,
      )
    nestle({ frame, wall, brass, pot }, this.room, [width * 0.6, height * 0.64])
    for (const [name, mesh] of Object.entries({ frame, wall, brass, pot }))
      this.renderer.solid(name, mesh)

    this.renderer.solid(
      'card',
      new Mesh().sheet(-82 * k, -32 * k, 82 * k, 32 * k, 0),
    )
    bindings.forEach(({ thick, tall }, i) => {
      const volume = this.shelved(thick * k, tall * k)
      this.renderer.solid('spine' + i, spineMesh(volume))
      this.renderer.solid('cover' + i, coverMesh(volume))
      this.renderer.solid('back' + i, backMesh(volume))
      this.renderer.solid('pages' + i, pagesMesh(volume))
    })
    const far = Math.max(width, height) * 3
    this.renderer.solid('desk', deskMesh(far, Math.max(720, height)))
  }

  private shelved(thick: number, tall: number): Volume {
    const board = 0.007 * tall
    const lip = 0.01 * tall
    return {
      width: tall * 0.68,
      height: tall - 2 * lip,
      thick: thick - 2 * board,
      board,
      lip,
      open: 0,
      near: 1,
    }
  }

  /** Stands a book on the shelf with its spine facing out. */
  private standing(i: number, volume: Volume, scale: number) {
    const { deck, books, k } = this.room!
    const lift = this.raised[i]
    const deep = volume.width / 2 + 1 + spineDepth(volume)
    return {
      position: [
        books[i].x + (volume.thick / 2) * scale,
        deck + (bindings[i].tall * k) / 2 + 15 * k * lift,
        books[i].z - deep * scale + 58 * k * lift,
      ] as Point,
      turnX: 2.5 * lift,
    }
  }

  private shelfItems(model: Matrix, skip = -1, pull = 0): Item[] {
    const { deck, k, top } = this.room!
    const get = (name: string) => this.renderer.saved(name)
    const shift: Point = [model[12], model[13], model[14]]
    const items: Item[] = [
      {
        solid: get('frame'),
        model,
        kind: WOOD,
        art: this.wood,
        varnish: [
          [0, deck, 0],
          [0, 1, 0],
        ],
      },
      {
        solid: get('wall'),
        model,
        kind: WOOD,
        art: this.wood,
        colour: '#e6cdbb',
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
        art: this.card,
        back: this.card,
      },
    ]
    bindings.forEach(({ thick, tall }, i) => {
      if (i === skip) return
      const { cloth } = this.look.covers[i]
      const volume = this.shelved(thick * k, tall * k)
      const { position, turnX } = this.standing(i, volume, 1)
      const at = place(
        position.map((n, axis) => n + shift[axis]) as Point,
        1,
        90,
        turnX,
      )
      const crowd = beside(this.room!, this.raised, i, shift, skip, pull)
      items.push(
        {
          solid: get('spine' + i),
          model: at,
          kind: LEATHER,
          colour: cloth,
          art: this.spines[i].art,
          warmth: this.raised[i],
          crowd,
        },
        ...['cover', 'back'].map((part) => ({
          solid: get(part + i),
          model: at,
          kind: PLAIN,
          colour: cloth,
          crowd,
        })),
        { solid: get('pages' + i), model: at, kind: EDGES, colour: EDGE },
      )
    })
    return items
  }

  private pool(): Point {
    const { deck, k } = this.room!
    return [-30 * k, deck + 270 * k, 385 * k]
  }

  private paintShelf(entrance: number) {
    const { k } = this.room!
    this.renderer.draw(
      this.shelfItems(place([0, 0, 260 * k * (1 - entrance)])),
      this.grain,
      {
        depth: 0,
        pool: this.pool(),
        settle: 0,
        dim: mix(0.4, SHELF_LIGHT, entrance),
      },
    )
  }

  private spots(): ShelfSpots {
    const { deck, gap, k, books, top } = this.room!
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
        box(books[i].x, deck, thick * k + gap, tall * k, books[i].z),
      ),
      card: box(0, top - 22 * k, 164 * k, 64 * k, 43 * k),
    }
  }

  /** Shows the bookcase and keeps it drawn until the returned function runs. */
  showShelf(
    host: HTMLElement,
    animate: boolean,
    place: (spots: ShelfSpots) => void,
  ) {
    cancelAnimationFrame(this.frame)
    this.still = !animate
    this.raised.fill(0)
    this.target = -1
    this.picked = false
    this.shown = animate ? 0 : 1
    this.speed = 0
    let leaving = false
    let last = 0
    const tick = (now: number) => {
      const step = last ? Math.min(40, now - last) : 16
      if (last) this.renderer.pace(now - last)
      last = now
      let moving = this.approach(Number(!leaving), leaving ? 14 : 10.5, step)
      this.raised.forEach((value, i) => {
        const goal = Number(i === this.target)
        const next = this.still
          ? goal
          : value + (goal - value) * (1 - Math.exp(-step / 70))
        this.raised[i] = Math.abs(goal - next) < 0.004 ? goal : next
        moving ||= this.raised[i] !== goal
      })
      this.paintShelf(this.shown)
      if (moving) this.frame = requestAnimationFrame(tick)
      else last = this.frame = 0
    }
    this.wake = () => {
      if (!this.frame) this.frame = requestAnimationFrame(tick)
    }
    const arrange = () => {
      if (!this.mount(host)) return
      place(this.spots())
      this.paintShelf(this.shown)
      this.wake()
    }
    this.frame = 0
    arrange()
    const watch = new ResizeObserver(arrange)
    watch.observe(host)
    return {
      leave: () => {
        leaving = true
        this.wake()
      },
      stop: () => {
        watch.disconnect()
        cancelAnimationFrame(this.frame)
        this.frame = 0
        this.wake = () => {}
        if (this.renderer.canvas.parentElement === host)
          this.renderer.canvas.remove()
      },
    }
  }
  private wake = () => {}

  /** A spring keeps its speed when it is turned back, so it never jumps. */
  private approach(goal: number, pull: number, step: number) {
    const t = step / 1000
    const away = this.shown - goal
    const push = (this.speed + pull * away) * t
    const ease = Math.exp(-pull * t)
    this.shown = goal + (away + push) * ease
    this.speed = (this.speed - pull * push) * ease
    if (Math.abs(this.shown - goal) > 0.001 || Math.abs(this.speed) > 0.01)
      return true
    this.shown = goal
    this.speed = 0
    return false
  }

  lift(index: number) {
    this.target = index
    this.wake()
  }

  pick(index: number) {
    this.picked = true
    this.lift(index)
  }

  private artwork(index: number, aspect: number, stock: Stock) {
    const { covers, hand, paper: sheet } = this.look
    const cover = covers[index]
    const key = [index, aspect.toFixed(2), cover.name, cover.plate].join('\n')
    if (this.cover?.key !== key) {
      if (this.cover) this.renderer.drop(this.cover.art)
      this.cover = {
        key,
        art: this.renderer.picture(coverArt(index, cover, aspect), 'foil'),
      }
    }
    // Draw it again if the handwriting had not arrived the first time.
    const written = document.fonts.check('400 20px ' + handFont(hand))
    const paper =
      key + JSON.stringify([stock, cover.owner, hand, sheet, written])
    if (this.pages?.key !== paper) {
      if (this.pages) {
        this.renderer.drop(this.pages.title)
        this.renderer.drop(this.pages.ruled)
      }
      this.pages = {
        key: paper,
        title: this.renderer.picture(pageArt(aspect, stock, this.look, cover)),
        ruled: this.renderer.picture(pageArt(aspect, stock, this.look, null)),
      }
    }
    return { cover: this.cover.art, ...this.pages }
  }

  /**
   * One shot, from the shelf to the open page. The last leaf turns over a
   * clear window, so the page underneath is the real one from the start.
   */
  openBook(
    host: HTMLElement,
    page: DOMRect,
    index: number,
    {
      launch = false,
      side = 1,
      stock,
    }: { launch?: boolean; side?: number; stock: Stock },
    done: () => void,
  ) {
    cancelAnimationFrame(this.frame)
    const fromShelf = this.picked || launch
    // A book can be chosen before the shelf has quite arrived.
    const late = this.picked ? 1 - this.shown : 0
    if (!this.picked) this.raised.fill(0)
    this.picked = false
    const bounds = host.getBoundingClientRect()
    if (!this.mount(host) || !page.width || !page.height) {
      done()
      return () => {}
    }
    const { renderer } = this
    const { eye, width: vw, height: vh } = renderer
    const { k } = this.room!
    const { width, height } = page
    const centre: Point = [
      page.left - bounds.left + width / 2 - vw / 2,
      vh / 2 - (page.top - bounds.top) - height / 2,
      0,
    ]
    const art = this.artwork(index, width / height, stock)
    const { thick, tall } = bindings[index]
    const { cloth } = this.look.covers[index]
    const phone = width > vw * 0.9

    const start = launch ? 420 : 0
    const land = fromShelf ? start + 900 : 420
    const opening = land - 60
    const leaves = opening + 330
    const stagger = 150
    const turning = 720
    const last = leaves + stagger * (LEAVES - 1) + 130
    const lifts = Array.from({ length: LEAVES }, (_, i) =>
      i === LEAVES - 1 ? last : leaves + stagger * i,
    )
    // On a phone the second half of the last turn happens off screen.
    const end = last + turning * (phone ? 0.68 : 0.94)
    const fade = 170

    const sized = (tall * k) / (height + 2 * LIP)
    const shelfThick = (thick * k) / sized - 2 * BOARD
    const shelfWidth = Math.min(width, height * 0.68)
    const away = eye * 0.6

    const paint = (t: number) => {
      this.covering = t < last + turning * 0.3
      const behind = late * Math.exp(-t / 110)
      const pull = smooth(clamp((t - start) / 430))
      const swing = fromShelf ? smooth(clamp((t - start - 270) / 630)) : 1
      const slide = fromShelf ? 1 : out(clamp(t / 460))
      const open = smooth(clamp((t - opening) / 760))
      const zoom = smooth(clamp((t - opening - 180) / (last - opening - 180)))
      const volume: Volume = {
        width: mix(shelfWidth, width, swing),
        height,
        thick: mix(shelfThick, THICK, swing),
        open,
        board: BOARD,
        lip: LIP,
        near: Math.sqrt(1 - zoom),
      }
      const depth = away * (1 - zoom)
      const drift = Math.min(width * 0.24, 230) * open * (1 - zoom)
      const rest: Point = [
        centre[0] * zoom + drift + (1 - slide) * side * vw * 1.5,
        centre[1] * zoom,
        -depth,
      ]
      const tiltX = -27 * (1 - zoom)
      const tiltZ = 5.5 * (1 - zoom)
      const desk = place(rest, 1, 0, tiltX, tiltZ)
      let model = desk
      if (swing < 1) {
        const from = this.standing(index, volume, sized)
        from.position[2] +=
          pull * (shelfWidth * sized * 1.06 + 40 * k) + 260 * k * behind
        from.position[1] += pull * 14 * k
        const arc = Math.sin(Math.PI * swing)
        model = place(
          [
            mix(from.position[0], rest[0], swing),
            mix(from.position[1], rest[1], swing) + arc * 26 * k,
            mix(from.position[2], rest[2], swing) + arc * 60 * k,
          ],
          Math.pow(sized, 1 - swing),
          90 * (1 - swing),
          mix(from.turnX + 3 * pull, tiltX, swing),
          tiltZ * swing,
        )
      }

      const items: Item[] = []
      let crowd: number[] | undefined
      // The shelf is long out of sight before the desk starts to take shadows.
      // Drawn any later, it would throw one across the desk and then vanish.
      if (fromShelf && t < land - 120) {
        // The camera drops from the shelf to the desk below it.
        const drop = smooth(clamp((t - start - 330) / 500))
        const shift: Point = [0, drop * vh * 2.6, 260 * k * behind]
        items.push(...this.shelfItems(place(shift), index, pull))
        crowd = beside(this.room!, this.raised, index, shift)
      }
      const above = Math.hypot(...rest.map((n, axis) => model[12 + axis] - n))
      const table = place(
        apply(desk, [0, 0, -THICK - BOARD]),
        1,
        0,
        tiltX,
        tiltZ,
      )
      items.push({
        solid: renderer.saved('desk'),
        model: table,
        kind: WOOD,
        art: this.wood,
        colour: '#dccabf',
        casts: false,
        crowd: resting(volume, above, table),
        // Nothing shows in the desk until the book is most of the way down.
        varnish:
          above < eye * 0.3
            ? [
                [0, 0, 0],
                [0, 0, 1],
              ]
            : undefined,
      })
      const shelfParts = items.length
      // Foil warms as the book comes out, and cools once it is on the desk.
      const warmth = fromShelf
        ? Math.max(this.raised[index], pull) *
          (1 - smooth(clamp((t - land + 200) / 350)))
        : 0
      const part = (name: string, mesh: Mesh) =>
        renderer.solid('open-' + name, mesh)
      items.push(
        {
          solid: part('spine', spineMesh(volume)),
          model,
          // Once the cover is nearly upright it hides all but a sliver of this,
          // beside the first page, where the gold lines looked like stray specks.
          kind: open > 0.45 ? PLAIN : LEATHER,
          colour: cloth,
          art: this.spines[index].art,
          warmth,
        },
        {
          solid: part('back', backMesh(volume)),
          model,
          kind: PLAIN,
          colour: cloth,
        },
        {
          solid: part('cover', coverMesh(volume)),
          model,
          kind: LEATHER,
          colour: cloth,
          art: art.cover,
          warmth,
        },
        {
          solid: part('pages', pagesMesh(volume)),
          model,
          kind: EDGES,
          colour: EDGE,
        },
      )
      const turns = lifts.map((at) => {
        const raw = clamp((t - at) / turning)
        return mix(raw, smooth(raw), 0.75)
      })
      if (open > 0)
        items.push({
          solid: part('lining', liningMesh(volume, turns[0])),
          model,
          kind: PLAIN,
          colour: this.endpaper(cloth),
        })
      if (swing === 1)
        turns.forEach((turn, i) => {
          items.push({
            solid: part(
              'leaf' + i,
              leafMesh(
                volume,
                turn,
                (LEAVES - i) * 0.5,
                (i + 1) * 0.5,
                turns[i - 1] ?? open,
                turns[i + 1] ?? 0,
              ),
            ),
            model,
            kind: PAPER,
            art: i ? art.ruled : art.title,
            back: art.ruled,
          })
        })
      if (t >= last)
        items.push({
          solid: part(
            'window',
            new Mesh().sheet(
              -width / 2,
              -height / 2,
              width / 2,
              height / 2,
              0.1,
            ),
          ),
          model,
          kind: WINDOW,
          art: art.ruled,
        })
      if (fromShelf && t < land + 60) {
        // Leave the shelf's own depth and shadow behind once out of the row.
        const free = clamp((t - start - 300) / 120)
        const landed = smooth(clamp((t - land + 120) / 180))
        for (const item of items.slice(shelfParts)) {
          item.held = free > 0
          item.shelter = free * (1 - landed)
          if (free < 1) item.crowd = crowd
        }
        // The book's own shadow arrives on the desk as it lands.
        items[shelfParts - 1].shelter = 1 - landed
      }
      const [px, py, radius] = this.pool()
      renderer.draw(items, this.grain, {
        depth,
        pool: [
          mix(px, 0, swing),
          mix(py, vh * 0.04, swing),
          mix(radius, Math.max(vw, vh) * 0.52, swing),
        ],
        settle: zoom,
        dim: fromShelf ? mix(mix(SHELF_LIGHT, 0.4, behind), 1, swing) : 1,
      })
      renderer.canvas.style.opacity = String(1 - clamp((t - end) / fade))
    }

    let elapsed = 0
    let before = 0
    let over = false
    const stop = (gently = false) => {
      if (over) return
      over = true
      cancelAnimationFrame(this.frame)
      this.frame = 0
      this.covering = false
      const { canvas } = renderer
      const clear = () => {
        canvas.style.opacity = ''
        if (canvas.parentElement === host) canvas.remove()
      }
      if (gently && !renderer.lost) {
        this.vanish = canvas.animate({ opacity: 0 }, 180)
        this.vanish.onfinish = clear
      } else clear()
      done()
    }
    const tick = (now: number) => {
      // A long frame while a page loads should not skip part of the turn.
      if (before) {
        const step = Math.min(40, now - before)
        elapsed += step / PACE
        // Books the finger only passed over settle back into the row.
        this.raised.forEach((value, i) => {
          if (i !== index) this.raised[i] = value * Math.exp(-step / 70)
        })
        renderer.pace(now - before)
      }
      before = now
      if (elapsed >= end + fade || renderer.lost) return stop()
      paint(elapsed)
      this.frame = requestAnimationFrame(tick)
    }
    paint(0)
    this.frame = requestAnimationFrame(tick)
    return stop
  }

  private endpaper(cloth: string) {
    const part = (i: number, to: number) =>
      Math.round(mix(parseInt(cloth.slice(i, i + 2), 16), to, 0.42))
        .toString(16)
        .padStart(2, '0')
    return '#' + part(1, 236) + part(3, 214) + part(5, 178)
  }
}
