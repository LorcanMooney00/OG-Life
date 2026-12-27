import { divide, tallOf, under, type Row } from './divide'

/** How many times as wide as it is high a board on a wall can be, with its frame. This one
 * has the fewest columns that make it as wide as `GOOD`, and always is between the other
 * two. */
const NARROWEST = 1.4
const GOOD = 1.6
const WIDEST = 2.6
/** It goes down two lines further rather than have a column for no more than those. */
const TWO_LINES = 90

export type Wall = {
  /** How far down the writing goes in the window, and how far Goals go down in one column
   * whatever the shape. */
  least: number
  furthest: number
  /** What there is of the board over and under the writing. */
  around: number
  /** How far what comes later is under what there is today. */
  apart: number
  /** How wide the board is with so many columns. */
  widthOf: (columns: number) => number
}

/** The last whole number for which something holds that doesn't from some number on. It is
 * taken to hold for `from`, and not for `to`. */
function last(from: number, to: number, holds: (n: number) => boolean) {
  while (to - from > 1) {
    const middle = Math.floor((from + to) / 2)
    if (holds(middle)) from = middle
    else to = middle
  }
  return from
}

/**
 * How far down the writing goes for the board to have the shape of a real one, and how
 * many columns there are on either side of Goals then, which are in the middle. `areas`
 * are what comes later, today, Goals and Shopping.
 */
export function shapeOf(areas: Row[][], wall: Wall) {
  const { least, furthest, around, apart, widthOf } = wall
  const plans = under(areas[1], areas[0], apart)
  const [tallPlans, ...talls] = [plans, ...areas].map((rows) =>
    tallOf(rows, 0, rows.length),
  )
  const at = (room: number) => {
    const [later, today, goals, right] = areas.map(
      (rows) => divide(rows, room).length,
    )
    const left = tallPlans > room ? later + today : Math.min(1, plans.length)
    const beside = Math.max(1, left, right)
    const wide = widthOf(2 * beside + Math.max(1, goals))
    return { beside, wide, count: left + goals + right }
  }
  const isAsWideAs = (times: number) => (room: number) =>
    at(room).wide >= times * (room + around)

  const from = Math.max(1, Math.floor(Math.min(talls[2], furthest)))
  const all = Math.max(tallPlans, ...talls, from) + 1
  const { wide } = at(last(from, all, isAsWideAs(GOOD)))
  // No further down than it takes to be no wider, but down to the foot of the window as far
  // as it is wide enough for that.
  const enough = last(from - 1, all, (room) => at(room).wide > wide) + 1
  const foot = last(from, least + 1, isAsWideAs(NARROWEST))
  const base = Math.max(enough, foot, Math.ceil(wide / WIDEST - around))
  const most = last(base, base + TWO_LINES, isAsWideAs(NARROWEST))
  const fewest = at(most).count
  const room = last(base - 1, most, (n) => at(n).count > fewest) + 1
  return {
    ...{ room, beside: at(room).beside },
    /** It is wider than its columns if those are too few for how tall they are. */
    wide: NARROWEST * (room + around),
  }
}
