import { Arrival } from './arrival'
import type { Renderer } from './renderer'
import type { Shelf } from './shelf'
import type { Snowfall } from './snow/snowfall'

/** After so long without a picture, nothing moves any more. */
const CALM = 160
/** So much of the time between two pictures goes into what is still to be made. */
const MAKES = 24

export const nothing = () => {}

/**
 * Draws the room with the bookcase and the whiteboard from picture to picture, for as
 * long as anything moves in it, and nothing after that.
 */
export class Drawing {
  /** What it is drawn in, if it is in sight. */
  host?: HTMLElement
  /** The same from when that is opened, also as long as it has no size yet. */
  private opened?: HTMLElement
  readonly arrival = new Arrival()
  /** The book that is lifted out of the row. */
  target = -1
  /** The shelf goes away again. */
  isLeaving = false
  /** Everything is in its place at once. */
  isStill = false
  /** Told when what there is to press on the shelves was moved, or put elsewhere. */
  moved = nothing
  placed = nothing
  /** Told once the reader has got to where they turned to. */
  arrived = nothing
  private renderer: Renderer
  private shelf: Shelf
  private snowfall: Snowfall
  private watch = new ResizeObserver(() => this.fit())
  /** Moves what the reader has in their hand, right before the next picture. */
  private hand?: FrameRequestCallback
  /** The next picture, and when the last one was, while they follow each other. */
  private frame = 0
  private last = 0
  /** When the reader last moved the board, which has a loop of its own. */
  private followed = 0
  private calm = 0

  constructor(renderer: Renderer, shelf: Shelf, snowfall: Snowfall) {
    this.renderer = renderer
    this.shelf = shelf
    this.snowfall = snowfall
  }

  get isBusy() {
    return !!this.frame || performance.now() - this.followed < CALM
  }

  /** Draws the next picture, and more of them until nothing moves any more. */
  wake() {
    if (this.host) this.frame ||= requestAnimationFrame(this.tick)
  }
  /** Draws one more once that is done, or not. */
  after(hand?: FrameRequestCallback) {
    this.hand = hand
    if (hand) this.wake()
  }
  /** Asks for a picture of something else. */
  ask(tick: (now: number) => void) {
    this.frame = requestAnimationFrame(tick)
  }
  stop() {
    clearTimeout(this.calm)
    cancelAnimationFrame(this.frame)
    this.frame = this.last = 0
  }

  private tick = (now: number) => {
    const { renderer, shelf } = this
    this.frame = 0
    if (renderer.lost) return
    const took = this.last ? now - this.last : 0
    if (took) renderer.pace(took)
    this.last = now
    const { place } = shelf.wall
    const { hand } = this
    this.hand = undefined
    hand?.(now)
    let isMoving = this.move(took || 16) || !!this.hand
    // Whatever was out of sight is made once nothing moves, one at a time.
    if (!isMoving) {
      this.last = 0
      isMoving = shelf.prepare()
    }
    this.paint()
    if (shelf.wall.place !== place) this.arrived()
    if (isMoving) this.wake()
    // Something in the picture may have asked for another one.
    else if (!this.frame) this.settle()
  }

  /** Moves everything on by so many milliseconds. Says whether any of it still moves. */
  private move(took: number) {
    const { arrival, isLeaving, isStill, target } = this
    const { gallery, gaze, raised, wall } = this.shelf
    const ms = Math.min(40, took)
    let isMoving = arrival.step(Number(!isLeaving), isLeaving ? 14 : 10.5, ms)
    raised.forEach((value, i) => {
      const goal = Number(i === target)
      const left = isStill ? 0 : Math.exp(-ms / 70)
      const next = goal + (value - goal) * left
      raised[i] = Math.abs(goal - next) < 0.004 ? goal : next
      isMoving ||= raised[i] !== goal
    })
    isMoving = gallery.step(isStill ? Infinity : ms) || isMoving
    isMoving = gaze.step(ms, isStill) || isMoving
    return wall.step(took) || isMoving
  }

  /** One that nobody will see move is as sharp as it gets. */
  paint(isLast = false) {
    clearTimeout(this.calm)
    this.snowfall.stop()
    if (!this.host) return
    this.renderer.hold(isLast)
    this.shelf.paint(this.arrival.at)
    this.moved()
  }
  /** Nothing moves any more but the snow, if that is in sight. */
  private settle() {
    if (this.isLeaving) return
    if (!this.renderer.isCoarse) return this.rest()
    this.calm = window.setTimeout(() => this.again(), CALM)
  }
  private rest() {
    const { shelf, snowfall } = this
    // From the board one only sees the globe if that is small, and often never again.
    if (!snowfall.start() && shelf.wall.place === 'board') snowfall.close()
  }
  /** Draws what stands still once more, as sharp as it gets. */
  again() {
    if (!this.host || this.frame || this.isLeaving) return
    this.paint(true)
    this.rest()
  }

  /** The reader has moved the board, or a list on it has grown. It is drawn in the same
   * picture as that, and the bookcase beside a small one grows after it. */
  follow() {
    const { isStill, renderer } = this
    const { wall } = this.shelf
    if (!this.host || wall.place !== 'board' || !wall.refresh(!isStill)) return
    const now = performance.now()
    if (now - this.followed < CALM) renderer.pace(now - this.followed)
    this.followed = now
    this.paint()
    if (wall.isGrowing) this.wake()
    else this.settle()
  }

  /** Makes all that is still missing on the shelves, a few things at a time, before the
   * next picture. Whoever sets off right after the start waits for a moment, rather than
   * halfway for what comes into sight there. */
  complete() {
    this.stop()
    const until = performance.now() + MAKES
    while (this.shelf.prepare())
      if (performance.now() > until) return this.ask(() => this.complete())
    this.wake()
  }

  /** Has the canvas in there, as large as that. Says whether it can be drawn on. */
  mount(host: HTMLElement) {
    const { renderer, shelf } = this
    const { canvas } = renderer
    this.snowfall.stop()
    // What comes next may move, as a book that opens.
    renderer.hold(false)
    if (canvas.parentElement !== host) host.prepend(canvas)
    canvas.style.opacity = ''
    const { width, height } = host.getBoundingClientRect()
    if (!width || !height) return false
    const isSize = width === renderer.width && height === renderer.height
    if (shelf.room && isSize && !shelf.things.isOld) return true
    renderer.resize(width, height)
    canvas.style.width = width + 'px'
    canvas.style.height = height + 'px'
    shelf.build()
    return true
  }

  /** Draws the room in there from now on, or once that has a size. Says whether it has. */
  open(host: HTMLElement) {
    this.close()
    this.opened = host
    this.watch.observe(host)
    return this.begin()
  }
  private begin() {
    const { opened } = this
    if (!opened || !this.mount(opened)) return false
    this.host = opened
    return true
  }
  /** What has a size that matters as well. */
  mind(el: HTMLElement) {
    this.watch.observe(el)
  }
  close() {
    const { canvas } = this.renderer
    this.stop()
    this.watch.disconnect()
    if (canvas.parentElement === this.opened) canvas.remove()
    this.host = this.opened = undefined
  }

  /** The screen or the board may have another size, or one at last. */
  private fit() {
    const { host, opened, renderer, shelf } = this
    if (!opened) return
    const { width, height } = opened.getBoundingClientRect()
    // A keyboard takes up a part of the screen for a while. The room goes on behind it.
    const isBehind = shelf.wall.place === 'board' && height < renderer.height
    const isSize = isBehind || height === renderer.height
    if (!host || width !== renderer.width || !isSize) this.arrange()
    else if (!shelf.wall.refresh(!this.isStill)) return
    this.paint()
    this.wake()
  }
  /** Puts everything in its place again, if the screen or the season has changed. */
  arrange() {
    if (this.begin()) this.placed()
  }
}
