// How a move goes from its start to its end. `t` is how far along it is, from 0
// to 1.

export const clamp = (n: number) => Math.max(0, Math.min(1, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
// Rounding can end this a hair above 1. The root of `1 - zoom` is then no
// number, and the whole picture went black just as the last leaf lifted.
export const smooth = (t: number) =>
  Math.min(1, t * t * t * (t * (6 * t - 15) + 10))
export const out = (t: number) => 1 - Math.pow(1 - t, 3)
