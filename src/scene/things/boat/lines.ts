import { clamp, mix } from '../../easing'
import { cross, unit, type Point } from '../../geometry'

/** A smooth line through values that are all as far from the next. */
export function through(...values: number[]) {
  const last = values.length - 1
  return (t: number) => {
    const i = Math.min(last - 1, Math.floor(t * last))
    const s = t * last - i
    const [b, c] = [values[i], values[i + 1]]
    const a = values[i - 1] ?? 2 * b - c
    const d = values[i + 2] ?? 2 * c - b
    const bend = 2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)
    return b + 0.5 * s * (c - a + s * bend)
  }
}

// The lines of the hull, from its stern to its stem.
/** How high its rail is, and where the planks end below, at the keel. */
export const sheer = through(85, 79, 76.6, 78, 84, 95)
const garboard = through(56, 34, 25, 23.4, 27, 40)
/** Half as wide as it is at the rail. */
export const beam = through(14, 21, 24.4, 23.6, 16.4, 0)
/** How full its sides are, and how far they are hollow where they run out into the keel,
 * as a glass does into its stem. */
const full = through(2.4, 3.4, 4.2, 4.1, 2.8, 1.5)
const hollow = through(1.15, 1.35, 1.3, 1.3, 1.2, 1.15)
/** Where it ends at the stern and at the stem, from the rail down. */
const aft = through(-86, -80, -73)
export const fore = through(73, 62, 55, 50.6, 46, 38)
/** Half as thick as the stem and the keel are. */
export const KEEL = 1.8

/** How far down from the rail to the keel something of that height is there. */
export const depthOf = (u: number, y: number) =>
  clamp((sheer(u) - y) / (sheer(u) - garboard(u)))

/** A spot on the side of the hull that one sees: `u` from its stern to its stem, `s` from
 * the rail down to the keel. */
export function hullAt(u: number, s: number): Point {
  const wide = beam(u) * (1 - clamp(s) ** full(u)) ** hollow(u)
  return [mix(aft(s), fore(s), u), mix(sheer(u), garboard(u), s), KEEL + wide]
}

/** The way it faces there. */
export function hullFaces(u: number, s: number): Point {
  const [u0, u1] = [Math.max(0, u - 0.01), Math.min(1, u + 0.01)]
  const [s0, s1] = [Math.max(0, s - 0.01), Math.min(1, s + 0.01)]
  const [a, b] = [hullAt(u0, s), hullAt(u1, s)]
  const [c, d] = [hullAt(u, s0), hullAt(u, s1)]
  return unit(
    cross(
      [d[0] - c[0], d[1] - c[1], d[2] - c[2]],
      [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    ),
  )
}
