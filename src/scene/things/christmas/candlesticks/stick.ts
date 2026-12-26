import type { Outline } from './turned'

/** A round foot in two steps, which rises to the stem in a curve. */
const FOOT: Outline = [
  [36.4, 0],
  [37.6, 1.2],
  [37.6, 3.4],
  [36, 4.9],
  [32, 6],
  [27.4, 7.4],
  [24, 9.2],
  [23, 10.4],
  [23.2, 12],
  [21.8, 13.4],
  [18.4, 14.8],
  [14.8, 17.2],
  [12, 20.6],
  [10, 24.6],
  [8.6, 28.4],
]
/** What holds the candle, with a pan for its wax. */
const CUP: Outline = [
  [6.2, 0],
  [9.4, 0.8],
  [10.4, 2.6],
  [9.4, 4.4],
  [6.8, 5.4],
  [7.6, 8],
  [10.2, 12],
  [12, 17],
  [12.4, 22],
  [11.6, 27],
  [10.2, 30],
  [11.4, 31.2],
  [16, 32.2],
  [19.4, 33.4],
  [20.4, 35],
  [19.6, 36.6],
  [17.8, 36.8],
  [14, 35],
  [7, 34.4],
]
/** How deep the candle stands in it. */
export const DEEP = 3

/** A bead between two necks. */
const ring = (out: number, neck: number): Outline => [
  [neck, 0],
  [out - 1.1, 0.9],
  [out, 2.6],
  [out - 1.1, 4.3],
  [neck, 5.2],
]

/** Swells from one neck to the next: widest low down (below 1), halfway, or high up. */
const swell = (
  [out, neck]: [number, number],
  high: number,
  { low = 1, round = 1.3, rows = 9 } = {},
): Outline =>
  Array.from({ length: rows }, (_, i) => {
    const t = (i + 1) / (rows + 1)
    const wide = Math.sin(Math.PI * t ** low) ** round
    return [neck + (out - neck) * wide, high * t]
  })

/** One on top of the other. */
function stacked(parts: [Outline, high?: number][]): Outline {
  let from = 0
  return parts.flatMap(([part, high = part.at(-1)![1]]) => {
    const foot = from
    from += high
    return part.map(([out, y]): [number, number] => [out, foot + y])
  })
}

const baluster = (high: number): [Outline, number] => [
  swell([13.8, 6.2], high, { low: 0.56 }),
  high,
]

/** Three of one set, from the tallest to the smallest. */
export const sticks = [
  stacked([
    [FOOT],
    [ring(13.4, 8)],
    baluster(66),
    [ring(10.4, 6.2)],
    [swell([12.6, 6], 24, { round: 0.7, rows: 7 }), 24],
    [ring(8.8, 6)],
    [swell([7.4, 5.6], 26, { low: 1.7, rows: 4 }), 26],
    [CUP],
  ]),
  stacked([
    [FOOT.map(([out, y]) => [out * 0.95, y])],
    [ring(13, 8)],
    baluster(63),
    [CUP],
  ]),
  stacked([
    [FOOT.map(([out, y]) => [out * 0.92, y])],
    [ring(12.4, 8)],
    [swell([13.4, 6.2], 24, { round: 0.7, rows: 7 }), 24],
    [CUP],
  ]),
]
