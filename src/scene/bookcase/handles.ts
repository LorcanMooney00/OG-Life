import type { Mesh, Point } from '../geometry'
import type { Rect } from './joinery'

/** Half its width, how high it is, and how far it stands out. */
const HALF = 40
const HIGH = 30
export const DEEP = 23
/** The flat rim around it, which is screwed on. */
const RIM = 6

/** A brass cup to pull a drawer with, open from below. */
function cup(mesh: Mesh, x: number, y: number, z: number) {
  const steps = 24
  // The rim, from its outer edge to the foot of the cup.
  const rim: [out: number, z: number, lean: number][] = [
    [RIM, 0, 1],
    [RIM, 1.6, 0.8],
    [RIM - 1.2, 2.8, 0.1],
    [0, 2.8, -0.05],
  ]
  const spot = (a: number, out: number): [Point, Point] => {
    const [s, c] = [Math.sin(a), Math.cos(a)]
    return [
      [x - (HALF + out) * c, y + (HIGH + out) * s, z],
      [-c, s, 0],
    ]
  }
  mesh.grid(steps, rim.length - 1, (u, v) => {
    const [out, up, lean] = rim[Math.round(v * (rim.length - 1))]
    const [p, n] = spot(Math.PI * u, out)
    const flat = Math.sqrt(1 - lean * lean)
    return [
      [p[0], p[1], p[2] + up],
      [n[0] * lean, n[1] * lean, flat],
      p[0] / 90,
      p[1] / 90,
      v > 0.9 ? 0.7 : 1,
    ]
  })
  // The cup, and its thick lower edge.
  mesh.grid(steps, 8, (u, v) => {
    const a = Math.PI * u
    const b = (Math.PI / 2) * v
    const [s, c] = [Math.sin(a), Math.cos(a)]
    const p: Point = [
      x - HALF * c,
      y + HIGH * s * Math.cos(b),
      z + 2.6 + DEEP * s ** 0.8 * Math.sin(b),
    ]
    const n = [
      -c / HALF,
      (s * Math.cos(b)) / HIGH,
      (Math.max(s, 0.02) * Math.sin(b)) / DEEP,
    ]
    const long = Math.hypot(...n)
    const open = 0.62 + 0.38 * Math.min(1, v * 2.5)
    return [p, n.map((m) => m / long) as Point, p[0] / 90, p[1] / 90, open]
  })
  mesh.grid(steps, 5, (u, v) => {
    const a = Math.PI * u
    const [s, c] = [Math.sin(a), Math.cos(a)]
    const b = Math.PI * (v * 1.4 - 0.4)
    const [r, q] = [1.7 * Math.cos(b), 1.7 * Math.sin(b)]
    // Out from the cup, as one looks at it from above.
    const [ox, oz] = [-c, s]
    return [
      [
        x + (HALF + r - 0.6) * ox,
        y - q - 0.4,
        z + 2.6 + (DEEP + r - 0.6) * s ** 0.8,
      ],
      [ox * Math.cos(b), -Math.sin(b), Math.max(oz, 0.05) * Math.cos(b)],
      u,
      v,
      0.8,
    ]
  })
}

/** How high the lower edge of the cups is, a little under the middle of the drawers. */
const heightOn = ([, low, , high]: Rect) => (low + high) / 2 - 10
export const topOn = (drawer: Rect) => heightOn(drawer) + HIGH + RIM

export function handles(mesh: Mesh, all: Rect[], z: number) {
  for (const drawer of all)
    cup(mesh, (drawer[0] + drawer[2]) / 2, heightOn(drawer), z)
}
