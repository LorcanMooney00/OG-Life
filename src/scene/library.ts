import type { Look } from '../lib/notebooks'
import { handFont, type Stock } from './art'
import { clamp } from './easing'
import { paintMoment } from './opening/moment'
import { planShot } from './opening/shot'
import { PACE } from './opening/timeline'
import { Pictures } from './pictures'
import { Renderer } from './renderer'
import { Shelf, type ShelfSpots } from './shelf'

export type { ShelfSpots }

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
    const { renderer, pictures, shelf } = this
    const shot = planShot(
      { renderer, pictures, shelf },
      { index, launch, fromShelf, side, late, stock, page, bounds },
    )
    const { last, turning, end, fade } = shot.times
    const paint = (t: number) => {
      this.covering = t < last + turning * 0.3
      paintMoment(shot, t)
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
        shelf.raised.forEach((value, i) => {
          if (i !== index) shelf.raised[i] = value * Math.exp(-step / 70)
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
}
