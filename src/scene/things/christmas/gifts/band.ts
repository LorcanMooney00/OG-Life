import type { Tone } from '../../../bricks/palette'
import type { Mesh, Point } from '../../../geometry'
import { add } from '../../shapes'
import { FOLDS, ROUND, SHADE } from './parcel'
import { ribbon } from '../ribbon'

type Band = {
  /** Over the top of the box, or around its sides. */
  over: boolean
  /** Where on that way round it is, and half as wide as it is. */
  at: number
  wide: number
  silk: Tone
  paper: Tone
}

/** The line round a box, once around its corners. */
function round(across: number, high: number, out: number) {
  const r = ROUND + out
  const [x, y] = [across / 2 + out - r, high / 2 + out - r]
  const corners = [
    [x, -y],
    [x, y],
    [-x, y],
    [-x, -y],
  ]
  const line = corners.flatMap(([cx, cy], corner) =>
    [0, 1, 2].map((i) => {
      const a = (corner - 1 + i / 2) * (Math.PI / 2)
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
    }),
  )
  return [...line, line[0]]
}

/** A ribbon round a box, and the shade on the paper beside it. */
export function band(
  mesh: Mesh,
  [w, h, d]: Point,
  { over, at, wide, silk, paper }: Band,
) {
  const around = (out: number, aside = 0, ends = 0): Point[] =>
    over
      ? round(d, h, out).map(([z, y]) => [at + aside, y + h / 2, z])
      : round(d, w + 2 * ends, out).map(([z, x]) => [x, at + aside, z])
  for (const side of [-1, 1]) {
    const [near, far] = [wide, wide + SHADE].map((n) => around(0.4, side * n))
    const shade = (m: Mesh) =>
      m.grid(1, near.length - 1, (u, v) => {
        const spot = (u ? far : near)[Math.round(v * (near.length - 1))]
        const facing: Point = over
          ? [0, (spot[1] - h / 2) / h, spot[2] / d]
          : [spot[0] / w, 0, spot[2] / d]
        return [spot, squarely(facing), 0, 0, 0.35 + 0.65 * u]
      })
    add(mesh, shade, { tone: paper })
  }
  const half: Point = over ? [wide, 0, 0] : [0, -wide, 0]
  // The one over the top crosses the one around the sides.
  ribbon(mesh, around(over ? 1.7 : 1.3, 0, FOLDS), {
    ...{ half: () => half, tones: [silk], hollow: 0.12, columns: 2 },
  })
}

/** The nearest way that a side of a box can face. */
function squarely(way: Point) {
  const most = Math.max(...way.map(Math.abs)) - 0.02
  return way.map((n) => (Math.abs(n) > most ? Math.sign(n) : 0)) as Point
}
