/** Across, and down. */
export type Point = [x: number, y: number]
export type Span = [least: number, most: number]
export type Box = { left: number; top: number; right: number; bottom: number }

/** How far the board or the shelf can be moved one way: for as long as something `written`
 * is in the middle of the view, from one of its ends to the other, and on over the wall
 * around it. */
export type Range = { written: Span; board: Span; wall: Span }

/** How far a flick goes on by itself, in pixels: so far for one of a pixel in each
 * millisecond, and a harder one goes more than so much further, as anywhere on a phone. */
const REACH = 110
const HARDER = 1.74
/** Any nearer to an end than this, one is there. */
const THERE = 24

export const between = (n: number, least: number, most: number) =>
  Math.max(least, Math.min(most, n))
/** The same for across and for down. */
export const both = <T>(of: (axis: 0 | 1) => T): [T, T] => [of(0), of(1)]

/**
 * From where to where one push takes it from there. A hard one ends with what is written,
 * or it would leave the reader in front of an empty board. The next one goes on from there
 * to the end of the board, and one more over the wall.
 */
export const reachFrom = (at: number, range: Range): Span => {
  const { written, board, wall } = range
  const ends = [written, board, wall]
  return [
    ends.find(([least]) => at > least + THERE)?.[0] ?? wall[0],
    ends.find(([, most]) => at < most - THERE)?.[1] ?? wall[1],
  ]
}

/** Where something comes to rest that a hand lets go of: wherever that is. */
export function restOf(at: number, speed: number, range: Range) {
  const on = Math.sign(speed) * REACH * Math.abs(speed) ** HARDER
  return Math.round(between(at + on, ...reachFrom(at, range)))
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

/**
 * How much of the way is behind somebody who has done that `part` of the steps up to
 * something that is `ratio` times as large from there. Each step makes it larger by the same
 * factor, and all of them go in one straight line.
 */
export const goneAfter = (part: number, ratio: number) =>
  Math.abs(ratio - 1) < 0.01 ? part : (ratio ** part - 1) / (ratio - 1)
