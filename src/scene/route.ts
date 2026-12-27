import { mix, smooth } from './easing'
import { evenly } from './evenly'
import type { Point } from './geometry'
import { walk, type Path, type Pose } from './walk'

/** How long the reader takes to turn to a board that has grown on the way. */
const EASES = 450

const poseBetween = (a: Pose, b: Pose, part: number): Pose => ({
  at: a.at.map((n, i) => mix(n, b.at[i], part)) as Point,
  turned: mix(a.turned, b.turned, part),
  lens: a.lens * (b.lens / a.lens) ** part,
  aside: mix(a.aside, b.aside, part),
  low: mix(a.low, b.low, part),
})
const between = (a: Path, b: Path, part: number): Path => ({
  corner: mix(a.corner, b.corner, part),
  wall: mix(a.wall, b.wall, part),
  middle: poseBetween(a.middle, b.middle, part),
  page: poseBetween(a.page, b.page, part),
})
/** Where somebody sees the same who has everything so many times as large. */
const largerPose = ({ at, ...aim }: Pose, by: number): Pose => ({
  ...{ ...aim, at: at.map((n) => n * by) as Point },
})
const larger = ({ corner, wall, middle, page }: Path, by: number): Path => ({
  ...{ corner: corner * by, wall: wall * by },
  ...{ middle: largerPose(middle, by), page: largerPose(page, by) },
})

/**
 * The way from the books to the board, and where the reader is on it. Something may come on
 * the board meanwhile, and it hangs elsewhere then. So the way goes over from the one that
 * they were on to that of now, and nothing jumps.
 */
export class Route {
  private now?: Path
  private before?: Path
  /** How far they were taken along with what is on the board. */
  private taken: Point = [0, 0, 0]
  /** How much of both is left, from 1 to 0. */
  private fresh = 0
  /** Only worked out once for each way, as most of the time that stays the same. */
  private pace?: { path: Path; from: string; at: (part: number) => number }

  private get path() {
    const { before, fresh, now } = this
    return before && fresh ? between(now!, before, smooth(fresh)) : now!
  }

  /** It goes like that, for somebody who sees the board as at the end of `seen` until they
   * have set off. */
  begin(now: Path, seen?: Path) {
    this.now = now
    this.before = seen
    this.taken = [0, 0, 0]
    this.fresh = seen ? 1 : 0
  }
  /** From now on it goes like that. Everything is so many times as large for somebody in
   * front of the bookcase, and nothing there looks any different. And whoever is in front
   * of the board is `taken` along with what they see on it. */
  change(now: Path, grown: number, taken: Point) {
    const left = smooth(this.fresh) * grown
    this.before = larger(this.path, grown)
    this.taken = this.taken.map((n, i) => n * left + taken[i]) as Point
    this.fresh = 1
    this.now = now
  }
  /** The reader moves the board by hand meanwhile. The way ends there from now on, and that
   * is no more to make up for than what a hand does in one picture. */
  move(now: Path) {
    this.now = now
  }
  /** They still had so many milliseconds to go, and have `left` that many. It is all made up
   * for when they get there, or sooner. */
  goOn(had: number, left: number) {
    const { fresh } = this
    const made = Math.min((fresh * left) / had, fresh - (had - left) / EASES)
    this.fresh = Math.max(0, made)
  }

  /** Where somebody is after that part of it, who sees the room `from` there before. */
  at(part: number, from: Pose, size: number[]): Pose {
    const { fresh, path, taken } = this
    const gone = part < 1 ? this.paceOn(path, from, size)(part) : 1
    const { at, ...aim } = walk(path, from, gone)
    const left = smooth(fresh)
    return { ...aim, at: at.map((n, i) => n + taken[i] * left) as Point }
  }
  private paceOn(path: Path, from: Pose, size: number[]) {
    const { pace } = this
    const begins = JSON.stringify(from)
    if (pace?.path === path && pace.from === begins) return pace.at
    const at = evenly((gone) => walk(path, from, gone), path, size)
    this.pace = { path, from: begins, at }
    return at
  }
}
