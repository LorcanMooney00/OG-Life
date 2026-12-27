import type { Overall } from './overall'

/** Across from the books (-1 is left, 1 is right), and how many shelves down. */
export type Way = readonly [across: number, down: number]
/** Under a finger, or let go of with a glide that takes about this long. */
export type Motion = { held?: boolean; glide?: number }

/** All that says what somebody has in front of them. */
export type Free = Pick<Gaze, 'at' | 'off' | 'size'> &
  Partial<Pick<Gaze, 'overall'>>

/** How slowly the shelf glides to where the reader looks. */
const GLIDE = 110
/** Nobody can tell this from being there: a part of the way, a pixel, and a size. */
const THERE = 0.002
const DOT = 0.5
const SAME = 0.0005

/**
 * Where in the bookcase the reader is looking. It starts at the books. Usually that is one
 * of the ways there are to look, as large as it is from there. Whoever has made it larger or
 * smaller has it anywhere: `off` the nearest of those by so much, and `size` times as large.
 * It is still there once a device has taken the graphics away, for the shelf to come back as
 * it was.
 */
export class Gaze {
  at: Way = [0, 0]
  /** In pixels of the shelves, to the right and up. */
  off: readonly [x: number, y: number] = [0, 0]
  size = 1
  /** How much of the room they see who have it as small as it gets. */
  overall?: Overall
  /** Whether a hand has it anywhere right now, or left it like that. */
  isFree = false
  /** Whether that is as good as one of the usual ways to look. */
  isUsual = true
  /** Where it goes, or is. */
  goal: Way = [0, 0]
  private motion: Motion = {}
  /** How large all furniture is. */
  private k = 0

  /** Goes there, or is there at once when it is `held`. Whatever it was off by before, or
   * larger, is made up for on the way, so that nothing jumps. */
  to(way: Way, motion: Motion = {}) {
    this.isFree = false
    this.isUsual = true
    this.goal = way
    this.motion = motion
    if (motion.held) this.at = way
  }

  /** Is there from the start. */
  rest(at: Way = [0, 0]) {
    this.at = this.goal = at
    this.motion = {}
    this.off = [0, 0]
    this.size = 1
    this.overall = undefined
    this.isFree = false
    this.isUsual = true
  }

  /** Has it like that, and stays there for as long as nobody goes anywhere. */
  hold({ at, off, size, overall }: Free, isUsual = false) {
    this.at = this.goal = at
    this.off = off
    this.size = size
    this.overall = overall
    this.isFree = true
    this.isUsual = isUsual
  }

  /** All furniture is so many times as large as in the code by now, as on a phone that was
   * turned round. What it is off by goes along. */
  fit(k: number) {
    const [x, y] = this.off.map((n) => (n * k) / (this.k || k))
    this.off = [x, y]
    this.k = k
  }

  /** Whether it has further to go. */
  step(ms: number, still: boolean) {
    if (this.isFree) return false
    const { held, glide } = this.motion
    // What a finger has set going runs out by itself, as on any page.
    const left = still && !glide ? 0 : Math.exp(-ms / (glide ?? GLIDE))
    const isStraight = this.straighten(left)
    const away = this.at.map((n, i) => n - this.goal[i])
    if (held || !away.some(Boolean)) return !isStraight
    if (away.every((n) => Math.abs(n * left) < THERE)) this.at = this.goal
    else
      this.at = [0, 1].map((i) => this.goal[i] + away[i] * left) as [
        number,
        number,
      ]
    return this.at !== this.goal || !isStraight
  }

  /** Makes up for more of what it is off by, and says whether that is all. */
  private straighten(left: number) {
    const [x, y] = this.off.map((n) => n * left)
    const more = Math.log(this.size) * left
    const { overall } = this
    if (overall) {
      const part = overall.part * left
      this.overall = part < THERE ? undefined : { ...overall, part }
    }
    this.off = Math.hypot(x, y) < DOT ? [0, 0] : [x, y]
    this.size = Math.abs(more) < SAME ? 1 : Math.exp(more)
    return this.size === 1 && !this.overall && !this.off.some(Boolean)
  }
}
