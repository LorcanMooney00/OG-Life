import { cross, unit, type Point } from '../../../geometry'

/** One place along a limb: where its middle is, and half its width and height there. */
export type Knot = [x: number, y: number, z: number, wide: number, high: number]

/** A slice of a limb: where its middle is, which way the limb goes on from there, what is
 * to the side of that and up from it, half as wide and high as it is and how fast those
 * grow, and how far along the limb it is. */
export type Slice = {
  at: Point
  way: Point
  side: Point
  up: Point
  wide: number
  high: number
  wider: number
  higher: number
  on: number
}
export type Limb = Slice[]

/** Knots in between, so many from each to the next, on a smooth line through all. */
function smooth(knots: Knot[], fine: number) {
  const last = knots.length - 1
  return Array.from({ length: last * fine + 1 }, (_, n) => {
    const i = Math.min(last - 1, Math.floor(n / fine))
    const t = n / fine - i
    const [b, c] = [knots[i], knots[i + 1]]
    const [a, d] = [knots[i - 1] ?? b, knots[i + 2] ?? c]
    return b.map((from, j) => {
      const bend = 2 * a[j] - 5 * from + 4 * c[j] - d[j]
      const turn = 3 * (from - c[j]) + d[j] - a[j]
      return from + 0.5 * t * (c[j] - a[j] + t * (bend + t * turn))
    })
  })
}

/** A limb that goes smoothly through all of its knots. */
export function limb(knots: Knot[], fine = 3): Limb {
  const line = smooth(knots, fine)
  let on = 0
  return line.map((knot, i) => {
    const [x, y, z, wide, high] = knot
    const [a, b] = [line[i - 1] ?? knot, line[i + 1] ?? knot]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1
    const [p, q, r, wider, higher] = b.map((n, j) => (n - a[j]) / long)
    const way: Point = [p, q, r]
    // Its side is as far towards the reader as it can be.
    const side = unit([-r * p, -r * q, 1 - r * r])
    on += Math.hypot(x - a[0], y - a[1], z - a[2])
    return {
      ...{ at: [x, y, z], way, side, up: cross(way, side) },
      ...{ wide, high, wider, higher, on },
    }
  })
}

/** The spot on the skin of a limb that is `turn` round from its side, `out` from the wood
 * and `on` from that slice, and which way the wood faces there. */
export function rim(slice: Slice, turn: number, out = 0, on = 0) {
  const { at, way, side, up, wider, higher } = slice
  const [wide, high] = [slice.wide + wider * on, slice.high + higher * on]
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  // It leans over where the limb gets thinner.
  const [m, n] = [c * high, s * wide]
  const lean = -(n * s * higher + m * c * wider)
  const facing = unit([
    side[0] * m + up[0] * n + way[0] * lean,
    side[1] * m + up[1] * n + way[1] * lean,
    side[2] * m + up[2] * n + way[2] * lean,
  ])
  const spot = at.map(
    (from, j) =>
      from +
      side[j] * c * wide +
      up[j] * s * high +
      way[j] * on +
      facing[j] * out,
  ) as Point
  return { spot, facing }
}
