import type { Point } from '../../../geometry'

/** From the middle to the middle of the fir, and how high that is above the shelf. */
export const ROUND = 62
export const HIGH = 20
/** It is less deep than wide. A true circle this far aside of the reader looks askew. */
export const DEEP = 0.78
/** What the sprigs are tied to: how far that reaches to either side, and up and down. */
export const WIDE = 20
export const TALL = 12

/** A spot on it, all in degrees: how far round it is from the front to the right, how far it
 * leans from outwards (0) over the top (90) to inwards, and how far out it is (1 is what the
 * sprigs are tied to). */
export function onRing(turn: number, lean: number, out = 1): Point {
  const [a, b] = [turn, lean].map((n) => (n * Math.PI) / 180)
  const away = ROUND + Math.cos(b) * WIDE * out
  return [
    Math.sin(a) * away,
    HIGH + Math.sin(b) * TALL * out,
    Math.cos(a) * away * DEEP,
  ]
}

export const dot = (a: number[], b: number[]) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
