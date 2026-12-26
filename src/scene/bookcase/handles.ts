import type { Mesh, Point } from '../geometry'
import { again, mark, type Rect } from './joinery'

/** Half its width, how high it is, and how far it stands out. */
const HALF = 40
const HIGH = 30
export const DEEP = 23
/** The flat rim around it, which is screwed on. */
const RIM = 6
const STEPS = 16

/** From the outer edge of the rim to the foot of the cup: how far out from that, how
 * far forward, and how much it faces outwards. */
const rim: [out: number, z: number, lean: number][] = [
  [RIM, 0, 1],
  [RIM - 0.4, 2.4, 0.6],
  [RIM - 1.6, 2.8, 0],
  [0, 2.8, 0],
]

/** A brass cup to pull a drawer with, open from below. */
function cup(mesh: Mesh, x: number, y: number, z: number) {
  mesh.grid(STEPS, rim.length - 1, (u, v) => {
    const [out, up, lean] = rim[Math.round(v * (rim.length - 1))]
    const [s, c] = [Math.sin(Math.PI * u), Math.cos(Math.PI * u)]
    const p: Point = [x - (HALF + out) * c, y + (HIGH + out) * s, z + up]
    const n: Point = [-c * lean, s * lean, Math.sqrt(1 - lean * lean)]
    return [p, n, p[0] / 90, p[1] / 90, v > 0.9 ? 0.6 : 1]
  })
  mesh.grid(STEPS, 6, (u, v) => {
    const [s, c] = [Math.sin(Math.PI * u), Math.cos(Math.PI * u)]
    const [up, on] = [Math.cos((Math.PI / 2) * v), Math.sin((Math.PI / 2) * v)]
    const p: Point = [
      x - HALF * c,
      y + HIGH * s * up,
      z + 2.6 + DEEP * s ** 0.8 * on,
    ]
    const n = [-c / HALF, (s * up) / HIGH, (Math.max(s, 0.02) * on) / DEEP]
    const long = Math.hypot(...n)
    const open = 0.55 + 0.45 * Math.min(1, v * 2.5)
    return [p, n.map((m) => m / long) as Point, p[0] / 90, p[1] / 90, open]
  })
  // Its thick lower edge.
  mesh.grid(STEPS, 4, (u, v) => {
    const [s, c] = [Math.sin(Math.PI * u), Math.cos(Math.PI * u)]
    const turned = Math.PI * (v * 1.4 - 0.4)
    const [out, down] = [1.7 * Math.cos(turned), 1.7 * Math.sin(turned)]
    return [
      [
        x - (HALF + out - 0.6) * c,
        y - down - 0.4,
        z + 2.6 + (DEEP + out - 0.6) * s ** 0.8,
      ],
      [
        -c * Math.cos(turned),
        -Math.sin(turned),
        Math.max(s, 0.05) * Math.cos(turned),
      ],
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
  const [first, ...others] = all.map(([left, , right]) => (left + right) / 2)
  const from = mark(mesh)
  cup(mesh, first, heightOn(all[0]), z)
  const to = mark(mesh)
  for (const x of others) again(mesh, from, to, x - first)
}
