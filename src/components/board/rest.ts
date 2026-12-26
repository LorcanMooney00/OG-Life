/** Across, and down. */
export type Point = [x: number, y: number]
export type Box = { left: number; top: number; right: number; bottom: number }

/** A flick is as good as having gone on at its speed for so many milliseconds. Up and
 * down a harder one goes further than that, as on any long page. */
const REACH = 370
const HARDER = 130
/** It stops anywhere, but is straightened when a column is nearly in front of the
 * reader: this much of the way to the next one. One that is on its way is taken along
 * from further off than one that was put down there. */
const NEARLY = 0.24
const CLOSE_BY = 0.32
/** Any slower than this, it was put down. */
const SLOW = 0.1
/** This much more one way than the other, a flick goes only that way. */
const MOSTLY = 1.7
/** So much of a column there is to be at the edge of the screen for its headings to be
 * read. */
const HEADED = 144
/** So much of a column is in sight at the least: this wide, and this part of the height
 * of the screen, or all that is written there. */
const WIDE = 56
const LEAST = 0.35
/** So much of the height is filled with writing where there was less. */
const FILLED = 0.6

/** What there is on the wall, by how far the board is moved for it. */
export type Wall = {
  /** From where to where it can be moved across, and how far down. */
  across: [least: number, most: number]
  down: number
  /** Where each column is right in front of the reader. */
  stops: number[]
  /** Where each of them is on the screen while the board isn't moved, in that order,
   * and what is in sight between the head of the page and the tab. */
  writing: Box[]
  sight: Box
  /** Whether several columns are in sight at once, and one is free to go past them. */
  isWide?: boolean
}
/** What a hand did: where the board was before it, where it is now, and how fast it
 * goes, in pixels for each millisecond. */
export type Push = { from: Point; at: Point; speed: Point; nearly?: number }

export const between = (n: number, least: number, most: number) =>
  Math.max(least, Math.min(most, n))
/** The same for across and for down. */
export const both = (at: (axis: 0 | 1) => number): Point => [at(0), at(1)]

/** From one column to the next across. */
const step = (stops: number[]) => {
  const gaps = stops.slice(1).map((stop, i) => stop - stops[i])
  return Math.min(...gaps.filter((gap) => gap > 1), 400)
}

/** As far as one push takes it across: nobody flies past a column. */
export function reachOf(stops: number[], at: number): [number, number] {
  const before = stops.filter((stop) => stop < at - 2)
  const after = stops.filter((stop) => stop > at + 2)
  return [
    before.length ? Math.max(...before) : Math.min(at, ...stops),
    after.length ? Math.min(...after) : Math.max(at, ...stops),
  ]
}

/**
 * From where to where the board can be moved across, of all the way to its `end`: as far
 * as there is anything written, with so much `around` it, and always to where Goals are in
 * the middle of the screen, which is so `wide`.
 */
export function acrossOf(
  columns: Box[],
  goals: number,
  { end, around, wide }: Record<'end' | 'around' | 'wide', number>,
): Wall['across'] {
  const home = between(goals, 0, end)
  const first = Math.min(...columns.map(({ left }) => left))
  const last = Math.max(...columns.map(({ right }) => right))
  return [
    between(first - around, 0, home),
    between(last + around - wide, home, end),
  ]
}

/** Where the board comes to rest after a push. */
export function restOf(
  { from, at, speed: [vx, vy], nearly = NEARLY }: Push,
  { across, down, stops, writing, sight, isWide }: Wall,
): Point {
  const isUpright = Math.abs(vy) > MOSTLY * Math.abs(vx)
  const isLevel = Math.abs(vx) > MOSTLY * Math.abs(vy)
  const [least, most] = isWide ? across : reachOf(stops, from[0])
  const goes = [
    isUpright ? 0 : vx * REACH,
    isLevel ? 0 : vy * (REACH + HARDER * Math.abs(vy)),
  ]
  let x = between(
    at[0] + goes[0],
    Math.max(across[0], least),
    Math.min(across[1], most),
  )
  let y = between(at[1] + goes[1], 0, down)

  const away = stops.map((stop) => Math.abs(stop - x))
  const nearest = away.indexOf(Math.min(...away))
  const isFlung = goes.some((far) => Math.abs(far) > SLOW * REACH)
  const moved = at.map((n, i) => Math.abs(n - from[i]))
  // Up or down, it goes no further sideways than the hand has taken it.
  const isTaken = moved[1] > MOSTLY * moved[0]
  const isFree = !isTaken || Math.abs(stops[nearest] - at[0]) <= moved[0] + 1
  const pull = (isTaken || isFlung ? CLOSE_BY : nearly) * step(stops)
  // Between two of them, one has to begin in sight.
  const isHeaded = writing.some(
    ({ left }) => left >= x && left - x + HEADED <= sight.right,
  )
  if (nearly && isFree && (away[nearest] < pull || !isHeaded))
    x = stops[nearest]

  const high = sight.bottom - sight.top
  const isSeen = ({ left, top, right, bottom }: Box) =>
    Math.min(right - x, sight.right) - Math.max(left - x, sight.left) >= WIDE &&
    Math.min(bottom - y, sight.bottom) - Math.max(top - y, sight.top) >=
      Math.min(LEAST * high, bottom - top) - 1
  if (!writing.length || writing.some(isSeen))
    return [Math.round(x), Math.round(y)]
  // There is hardly more than the board or the wall, so it goes to the nearest writing.
  const { top, bottom } = writing[nearest]
  const filled = Math.min(bottom - top, FILLED * high)
  y = between(y, top + filled - sight.bottom, bottom - filled - sight.top)
  return [Math.round(stops[nearest]), Math.round(between(y, 0, down))]
}

/** A glide never takes less than this, nor longer. */
const SHORT = 180
const LONG = 2400
/** From standing still to somewhere close by, and further away. */
const HOME = 340
const AWAY = 560

/** How long a glide takes that begins so fast, and only gets slower. */
export function timeOf(way: number, speed: number) {
  if (way * speed > 0) return between((4 * way) / speed, SHORT, LONG)
  return between(Math.abs(way), HOME, AWAY)
}

/**
 * How far a glide is after so much of its time. It begins as fast as the hand was,
 * wherever it ends, and gets there slower and slower.
 */
export function glideAt(from: number, to: number, speed: number, time: number) {
  const way = to - from
  return (ms: number) => {
    const done = Math.min(1, ms / time)
    return to - (way + (4 * way - speed * time) * done) * (1 - done) ** 4
  }
}
