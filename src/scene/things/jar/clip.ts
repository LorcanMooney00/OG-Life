import { STRIDE, type Mesh, type Point } from '../../geometry'
import { skin } from '../christmas/globe/forms'
import { spotOf, type Ink } from './art'
import { rounded } from './outline'

/** The clip of a cap, from its end down to its tip: how high, how far out from the middle
 * of the pen, and half its width and its thickness. It grows out of the end, stands clear
 * of the side, and comes back to it with its tip. */
const bar: [high: number, out: number, wide: number, thick: number][] = [
  [174.2, 5, 2.5, 1],
  [173.7, 8, 2.6, 1],
  [172, 10.4, 2.6, 0.9],
  [168, 11.4, 2.55, 0.75],
  [152, 11.5, 2.4, 0.7],
  [137, 11.3, 2.2, 0.7],
  [131, 10.8, 2, 0.95],
  [128.6, 10.7, 1.5, 0.9],
  [127.8, 10.7, 0.05, 0.05],
]
const TIP = 127.8

/** The same bar, bent without a corner: each pair of numbers by itself. */
const STEPS = 2
const highs = rounded(
  bar.map(([high, out]) => [out, high]),
  STEPS,
)
const sizes = rounded(
  bar.map(([, , wide, thick]) => [wide, thick]),
  STEPS,
)

function at(v: number) {
  const spot = v * (highs.length - 1)
  const i = Math.min(highs.length - 2, Math.floor(spot))
  const part = (line: typeof highs, axis: 0 | 1) =>
    line[i][axis] + (spot - i) * (line[i + 1][axis] - line[i][axis])
  return {
    ...{ out: part(highs, 0), high: part(highs, 1) },
    ...{ wide: part(sizes, 0), thick: part(sizes, 1) },
  }
}

/** Flat, with rounded edges. */
const squared = (n: number) => Math.sign(n) * Math.abs(n) ** 0.55

/** How much light the clip leaves to the side of the cap under it. */
export function underClip(high: number, round: number) {
  const aside = Math.abs(((round + 0.5) % 1) - 0.5) * 2 * Math.PI * 8.8
  const along = Math.min(1, Math.max(0, (high - TIP + 2) / 3, 0))
  return 1 - 0.7 * (high < 174 ? along : 0) * Math.exp(-((aside / 3) ** 4))
}

/** A moulded bar in front of a pen that stands. */
export function clip(mesh: Mesh, ink: Ink) {
  const start = mesh.data.length
  skin(
    mesh,
    [10, highs.length - 1],
    (u, v): Point => {
      const { out, high, wide, thick } = at(v)
      const before = at(Math.max(0, v - 0.01))
      const after = at(Math.min(1, v + 0.01))
      const [run, rise] = [after.out - before.out, before.high - after.high]
      const long = Math.hypot(run, rise) || 1
      const a = u * 2 * Math.PI
      const up = thick * squared(Math.sin(a))
      return [
        wide * squared(Math.cos(a)),
        high + (up * run) / long,
        out + (up * rise) / long,
      ]
    },
    // Little light gets under it.
    (u) => (u > 0.5 && u < 1 ? 0.35 : 1),
  )
  const [u, v] = spotOf(ink)
  for (let i = start; i < mesh.data.length; i += STRIDE) {
    mesh.data[i + 6] = u
    mesh.data[i + 7] = v
  }
}
