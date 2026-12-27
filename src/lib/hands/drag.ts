import type { Mover } from './mover'
import { between, both, type Point } from './rest'

/** As straight as this, up and down or across, it is meant to be quite so. That is over
 * as soon as it goes so far aside, of which it forgets most again on so much of its way:
 * a hand that turns is free at once, and one that is only a little crooked never is. */
const STRAIGHT = 0.36
const ASIDE = 20
const FORGETS = 55
/** Held still for so long, it was put down. */
const PUT = 80
/** Its speed is that of so many milliseconds. */
const MOMENTS = 40
/** Less than one picture says little about it. */
const PICTURE = 16

/** Which way a push doesn't go at all: 0 across, 1 up and down. */
const stillOf = (gone: Point) =>
  [0, 1].find((i) => Math.abs(gone[i]) < STRAIGHT * Math.abs(gone[1 - i])) ?? -1

const faster = (a: number, b: number) => (Math.abs(a) > Math.abs(b) ? a : b)

type Beginning = {
  /** What it does before that is not meant. */
  from: number
  /** How far it goes before it moves anything. */
  firm: number
  /** Whether it began at the very top, from where a finger pulls the page down, which
   * refreshes it. */
  isPull?: boolean
}

/** What a hand needs of what it moves. */
export type Held = Pick<Mover, 'at' | 'scale' | 'hold' | 'drag' | 'letGo'>

/** One finger, or a mouse, that moves the board or the shelf in any direction, as far as
 * it likes. */
export class Drag {
  /** Whether it moves that by now, and is no press any more. */
  isMoved = false
  private view: HTMLElement
  private mover: Held
  private spot: Point
  private begins: Beginning
  /** When it got there, and since when it moves anything. */
  private at: number
  private since = 0
  /** Which way the hand isn't meant to go, and how far it went there lately. */
  private still = -1
  private aside = 0
  private speed: Point = [0, 0]
  /** The same one step before. In an app Android runs ahead of the finger, and the last
   * step is a standstill, until that has come after. */
  private before = this.speed

  constructor(view: HTMLElement, mover: Held, spot: Point, begins: Beginning) {
    this.view = view
    this.mover = mover
    this.spot = spot
    this.begins = begins
    this.at = begins.from
  }

  move([now]: Point[], at: number) {
    const { view, mover, begins } = this
    const by = both((i) => now[i] - this.spot[i])
    if (!this.isMoved) {
      if (at < begins.from) this.spot = now
      else if (Math.hypot(...by) >= begins.firm) {
        this.isMoved = true
        // From here on, or it would jump that far.
        this.spot = now
        this.at = this.since = at
        this.still = stillOf(by)
        mover.hold()
      }
      return
    }
    this.spot = now
    const { still } = this
    if (still >= 0) {
      this.aside *= Math.exp(-Math.abs(by[1 - still]) / FORGETS)
      this.aside += by[still]
      if (Math.abs(this.aside) > ASIDE) this.still = -1
    }
    // The page is pulled down instead.
    if (view.closest('[data-pulling]')) return
    const { scale } = mover
    const goes = both((i) => (i === this.still ? 0 : -by[i] / scale))
    const ms = Math.max(1, at - this.at)
    this.at = at
    // A hard swipe is over sooner than that, and isn't any slower for it.
    const newly = ms / between(at - this.since, Math.max(ms, PICTURE), MOMENTS)
    const { speed } = this
    this.before = speed
    this.speed = both((i) => speed[i] + (goes[i] / ms - speed[i]) * newly)
    // There is more of the wall above, for a board that is larger or smaller.
    const top = Number(view.dataset.top ?? 0)
    const isOver = begins.isPull && mover.at[1] + goes[1] < top
    mover.drag(isOver ? [goes[0], top - mover.at[1]] : goes)
  }

  /** Lets go of it, and it goes on as fast as the hand did, unless that has only put it
   * down. */
  leave(at: number, isPut: boolean) {
    const isStill = isPut || at - this.at > PUT
    const { speed, before } = this
    this.mover.letGo(
      isStill ? [0, 0] : both((i) => faster(speed[i], before[i])),
    )
  }
}
