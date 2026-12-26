import { cross, unit, type Mesh, type Point } from '../../geometry'
import { GRAIN, VARNISH } from './hull'

type Spar = [from: Point, to: Point]
/** Leaning back a little, as old ones do. */
export const mast: Spar = [
  [18, 70, 0],
  [10, 297, 0],
]
export const bowsprit: Spar = [
  [44, 84, 0],
  [107, 101.6, 0],
]
/** These two are blown out to this side. */
export const boom: Spar = [
  [15, 97, 1],
  [-100, 100.4, 17],
]
export const gaff: Spar = [
  [11, 207, 1],
  [-52, 289, 16],
]

/** A spot on one of them. */
export const on = ([from, to]: Spar, t: number) =>
  from.map((n, i) => n + (to[i] - n) * t) as Point

type Outline = [along: number, radius: number][]
/** A round spar, as thick as that along the way. */
function spar(mesh: Mesh, line: Spar, outline: Outline, tone: number) {
  const [from, to] = line
  const all = to.map((n, i) => n - from[i]) as Point
  const long = Math.hypot(...all)
  const way = unit(all)
  const aside = unit(cross(way, [0, 0, 1]))
  const front = cross(aside, way)
  const last = outline.length - 1
  mesh.grid(8, last, (u, v) => {
    const [t, r] = outline[Math.round(v * last)]
    const [c, s] = [Math.cos(u * 2 * Math.PI), Math.sin(u * 2 * Math.PI)]
    const n = aside.map((m, i) => m * c + front[i] * s) as Point
    const at = on(line, t).map((m, i) => m + n[i] * r) as Point
    return [at, n, (t * long) / GRAIN[0], tone + (u * 6) / GRAIN[1], VARNISH]
  })
}

/** The mast, its boom and gaff, and the bowsprit. */
export function spars(mesh: Mesh) {
  spar(
    mesh,
    mast,
    [
      [0, 3],
      [0.45, 2.9],
      [0.8, 2.3],
      [1, 1.6],
      [1, 0],
    ],
    0.42,
  )
  spar(
    mesh,
    bowsprit,
    [
      [0, 2.5],
      [0.5, 2.3],
      [1, 1.5],
      [1, 0],
    ],
    0.6,
  )
  spar(
    mesh,
    boom,
    [
      [0, 1.6],
      [0.5, 2.3],
      [1, 1.5],
      [1, 0],
    ],
    0.44,
  )
  spar(
    mesh,
    gaff,
    [
      [0, 2],
      [0.5, 1.9],
      [1, 1.2],
      [1, 0],
    ],
    0.62,
  )
}
