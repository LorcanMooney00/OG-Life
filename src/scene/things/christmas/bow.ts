import type { Tone } from '../../bricks/palette'
import { place, type Matrix, type Mesh, type Point } from '../../geometry'
import { add, curve } from '../shapes'
import { ribbon } from './ribbon'

type Satin = {
  /** Half as wide as the ribbon, for a bow with loops one long. */
  wide: number
  tones: [outside: Tone, inside: Tone]
  /** How far in front of the knot the edge is that its tails hang over. */
  edge: number
}
/** One loop, from the knot and back to it. */
const LOOP: Point[] = [
  [0.02, 0.08, 0],
  [0.24, 0.36, 0],
  [0.58, 0.58, 0],
  [0.9, 0.5, 0],
  [1.03, 0.26, 0],
  [0.86, 0.07, 0],
  [0.45, 0.03, 0],
  [0.02, 0.03, 0],
]

/** A satin bow: two loops, two tails and the knot that holds them. */
export function bow(mesh: Mesh, to: Matrix, satin: Satin) {
  add(
    mesh,
    (m) => {
      for (const way of [-1, 1]) {
        add(m, (one) => loop(one, way, satin), {
          to: place([0, 0, 0], 1, way * -20, 32, way * (way > 0 ? 5 : 9)),
        })
        tail(m, way, satin)
      }
      knot(m, satin)
    },
    { to },
  )
}

/** Gathered in the knot, and as wide as the ribbon is further out. */
function loop(mesh: Mesh, way: number, { wide, tones }: Satin) {
  const line = LOOP.map(([x, y, z]): Point => [way * x, y, z])
  const out = (t: number) => Math.sin(Math.PI * t)
  ribbon(mesh, curve(line, 4), {
    half: (t) => [0, 0, way * wide * (0.3 + 0.7 * out(t) ** 0.6)],
    tones,
    open: (t) => [0.4 + 0.6 * out(t), 0.15 + 0.3 * out(t)],
    thick: 0.012,
  })
}

/** Lies on the box as far as its edge, and hangs down from there. */
function tail(mesh: Mesh, way: number, { wide, tones, edge }: Satin) {
  const line: Point[] = [
    [0, 0.08, 0.05],
    [0.16, 0.12, edge * 0.45],
    [0.36, 0.05, edge * 0.9],
    [0.45, -0.04, edge + 0.07],
    [0.5, -0.24, edge + 0.08],
    [0.62, way > 0 ? -0.56 : -0.7, edge + 0.13],
  ]
  ribbon(
    mesh,
    curve(
      line.map(([x, y, z]) => [way * x, y, z]),
      4,
    ),
    {
      half: (t) => {
        const w = wide * (0.35 + 0.6 * Math.min(1, t * 2.6))
        return [w * (0.86 + 0.14 * t), 0, -way * w * 0.5 * (1 - t)]
      },
      tones: [tones[1], tones[0]],
      open: (t) => [0.4, 0.4 + 0.6 * Math.min(1, t * 2)],
      notch: wide,
      thick: 0.012,
    },
  )
}

/** Wrapped once around the middle, and softly creased. */
function knot(mesh: Mesh, { wide, tones: [tone] }: Satin) {
  const size = [0.7, 0.66, 0.8].map((n) => n * wide)
  const round = (n: number) => Math.sign(n) * Math.abs(n) ** 0.7
  add(
    mesh,
    (m) =>
      m.grid(12, 6, (u, v) => {
        const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI]
        const [x, y, z] = [
          Math.sin(a) * Math.cos(b),
          Math.sin(b),
          Math.cos(a) * Math.cos(b),
        ]
        const crease = Math.sin(x * 8)
        return [
          [round(x) * size[0], 0.15 + round(y) * size[1], round(z) * size[2]],
          [x + crease * 0.25, y, z],
          0,
          0,
          0.8 + 0.2 * crease,
        ]
      }),
    { tone },
  )
}
