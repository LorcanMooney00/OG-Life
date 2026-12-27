import type { Hangs } from './moving'
import { both, glideAt, goneAfter, timeOf, type Point } from './rest'

/** Where it goes by itself, how large it is there, and how it gets there: where it is after
 * so many milliseconds, across and down, and how large. */
export type Gliding = {
  to: Point
  size: number
  began: number
  is: ((ms: number) => number)[]
  grown: (ms: number) => number
  /** Whether it goes to a line that is written on, and then nowhere else across. */
  isToPen?: boolean
}

/** How long it takes to walk up to it from further away, or back. Whoever is moved
 * aside on the way walks on about as fast: they are almost there after three times the
 * second of these. */
const WALK = 520
export const WALKS_ON = 130
/** Nobody can tell this from being there. */
const THERE = 0.2
const AS_LARGE = 0.0003

/** From where it is there, as fast as it was at first. */
export function swingTo(
  at: Point,
  to: Point,
  size: number,
  speed: Point,
): Gliding {
  const is = both((i) => {
    const time = timeOf(to[i] - at[i], speed[i])
    return glideAt(at[i], to[i], speed[i], time)
  })
  return { to, size, began: 0, is, grown: () => size }
}

/** It follows a wheel or a key: it is almost there after three times as long as `slowly`,
 * in milliseconds. */
export function followTo(
  at: Point,
  to: Point,
  size: number,
  slowly: number,
): Gliding {
  const is = both(
    (i) => (ms: number) => to[i] + (at[i] - to[i]) * Math.exp(-ms / slowly),
  )
  return { to, size, began: 0, is, grown: () => size }
}

/** Goes there in a straight line until it is that large, as somebody walks up to it, or
 * away. */
export function walkTo(
  at: Point,
  to: Point,
  [was, size]: [was: number, size: number],
  slowly?: number,
): Gliding {
  const done = slowly
    ? (ms: number) => 1 - Math.exp(-ms / slowly)
    : glideAt(0, 1, 0, WALK)
  const ratio = size / was
  const is = both(
    (i) => (ms: number) => at[i] + (to[i] - at[i]) * goneAfter(done(ms), ratio),
  )
  return { to, size, began: 0, is, grown: (ms) => was * ratio ** done(ms) }
}

/** Where it is by now, and whether that is where it goes to. */
export function reached({ to, size, began, is, grown }: Gliding, now: number) {
  const at = both((i) => is[i](now - began))
  const large = grown(now - began)
  const isThere =
    at.every((n, i) => Math.abs(n - to[i]) < THERE) &&
    Math.abs(large / size - 1) < AS_LARGE
  return isThere ? { at: to, size, isThere } : { at, size: large, isThere }
}

/** Where it is once it has become `by` times as large around a spot of the view, with what
 * was under that still there. */
export const grownAt = (
  at: Point,
  by: number,
  spot: Point,
  ways: [across: Pick<Hangs, 'from'>, down: Pick<Hangs, 'from'>],
): Point =>
  both((i) => {
    const { from } = ways[i]
    return from + by * (spot[i] + at[i] - from) - spot[i]
  })
