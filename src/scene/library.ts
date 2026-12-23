import { bindings } from '../lib/bindings'
import type { Look } from '../lib/notebooks'
import { handFont, type Stock } from './art'
import {
  backMesh,
  coverMesh,
  leafMesh,
  liningMesh,
  pagesMesh,
  spineMesh,
  type Volume,
} from './book'
import { clamp, mix, out, smooth } from './easing'
import { apply, Mesh, place, type Point } from './geometry'
import { beside, resting } from './light/occlusion'
import { Pictures } from './pictures'
import { Renderer, type Item } from './renderer'
import { EDGES, LEATHER, PAPER, PLAIN, WINDOW, WOOD } from './shaders'
import { EDGE, Shelf, SHELF_LIGHT, type ShelfSpots } from './shelf'

export type { ShelfSpots }

const BOARD = 6
const LIP = 9
const THICK = 26
const LEAVES = 4
/** Stretches the whole opening evenly. Higher is slower. */
const PACE = 1.4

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

class Library {
  readonly renderer: Renderer
  private pictures: Pictures
  private shelf: Shelf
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

  constructor(
    look: Look,
    renderer: Renderer,
    wood: HTMLImageElement,
    grain: HTMLImageElement,
  ) {
    this.renderer = renderer
    this.pictures = new Pictures(look, renderer, wood, grain)
    this.shelf = new Shelf(renderer, this.pictures)
  }

  dress(look: Look) {
    this.pictures.dress(look)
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
      this.shelf.build()
    }
    return true
  }

  /** Shows the bookcase and keeps it drawn until the returned function runs. */
  showShelf(
    host: HTMLElement,
    animate: boolean,
    place: (spots: ShelfSpots) => void,
  ) {
    cancelAnimationFrame(this.frame)
    this.still = !animate
    this.shelf.raised.fill(0)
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
      this.shelf.raised.forEach((value, i) => {
        const goal = Number(i === this.target)
        const next = this.still
          ? goal
          : value + (goal - value) * (1 - Math.exp(-step / 70))
        this.shelf.raised[i] = Math.abs(goal - next) < 0.004 ? goal : next
        moving ||= this.shelf.raised[i] !== goal
      })
      this.shelf.paint(this.shown)
      if (moving) this.frame = requestAnimationFrame(tick)
      else last = this.frame = 0
    }
    this.wake = () => {
      if (!this.frame) this.frame = requestAnimationFrame(tick)
    }
    const arrange = () => {
      if (!this.mount(host)) return
      place(this.shelf.spots())
      this.shelf.paint(this.shown)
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
    if (!this.picked) this.shelf.raised.fill(0)
    this.picked = false
    const bounds = host.getBoundingClientRect()
    if (!this.mount(host) || !page.width || !page.height) {
      done()
      return () => {}
    }
    const { renderer } = this
    const { eye, width: vw, height: vh } = renderer
    const { k } = this.shelf.room!
    const { width, height } = page
    const centre: Point = [
      page.left - bounds.left + width / 2 - vw / 2,
      vh / 2 - (page.top - bounds.top) - height / 2,
      0,
    ]
    const art = this.pictures.artwork(index, width / height, stock)
    const { thick, tall } = bindings[index]
    const { cloth } = this.pictures.look.covers[index]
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
        const from = this.shelf.standing(index, volume, sized)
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
        items.push(...this.shelf.items(place(shift), index, pull))
        crowd = beside(this.shelf.room!, this.shelf.raised, index, shift)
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
        art: this.pictures.wood,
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
        ? Math.max(this.shelf.raised[index], pull) *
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
          art: this.pictures.spines[index].art,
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
      const [px, py, radius] = this.shelf.pool()
      renderer.draw(items, this.pictures.grain, {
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
        this.shelf.raised.forEach((value, i) => {
          if (i !== index) this.shelf.raised[i] = value * Math.exp(-step / 70)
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
