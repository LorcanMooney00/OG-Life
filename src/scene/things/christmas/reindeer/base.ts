import { Mesh, STRIDE, type Point } from '../../../geometry'
import { skin } from '../globe/forms'

/** Half as long as it is, how high, and half as deep. */
export const BASE = [78, 9, 24]
/** How far in from its side each step of its edge is and how high, up to its flat top. */
const EDGE: [inset: number, y: number][] = [
  [1.6, 0],
  [0.3, 1.2],
  [0, 3],
  [0.1, 5.2],
  [0.9, 7.2],
  [2.4, 8.5],
  [4.6, 9],
]
/** A little fuller than an oval. */
const FULL = 2.3
/** How large the picture of the wood is across the grain. */
const GRAIN = 46

/** A low slab of walnut, dark around each of the `hoofs`. */
export function base(hoofs: Point[]) {
  const mesh = new Mesh()
  const [wide, , deep] = BASE
  const round = (n: number) => Math.sign(n) * Math.abs(n) ** (2 / FULL)
  const last = EDGE.length - 1
  const side = (u: number, v: number): Point => {
    const i = Math.min(last - 1, Math.floor(v * last))
    const [[from, low], [to, high]] = [EDGE[i], EDGE[i + 1]]
    const t = v * last - i
    const inset = from + (to - from) * t
    const a = -u * Math.PI * 2
    return [
      (wide - inset) * round(Math.cos(a)),
      low + (high - low) * t,
      (deep - inset) * round(Math.sin(a)),
    ]
  }
  // Hardly any light gets under its edge.
  skin(mesh, [56, last], side, (_, v) => Math.min(1, 0.1 + 1.8 * v))
  const [x1, z1] = [wide - EDGE[last][0], deep - EDGE[last][0]]
  mesh.grid(52, 10, (u, v) => {
    const s = Math.sin((u - 0.5) * Math.PI)
    const x = x1 * s
    const left = 1 - Math.abs(s) ** FULL
    const z = z1 * (1 - 2 * v) * left ** (1 / FULL)
    // Its edge catches the light, and that goes on over it for a little.
    const out = 1 - left * (1 - Math.abs(1 - 2 * v) ** FULL)
    let open = 0.76 + 0.24 * out ** 4
    for (const [a, , b] of hoofs) {
      const far = Math.hypot((x - a) / 8, (z - b) / 6)
      open *= 1 - 0.92 * Math.exp(-((Math.max(0, far - 0.55) * 1.5) ** 2))
    }
    return [[x, BASE[1], z], [0, 1, 0], 0, 0, open]
  })
  // Sawn along the trunk, so the rings lie along it.
  const { data } = mesh
  for (let i = 0; i < data.length; i += STRIDE) {
    const [x, y, z] = [data[i], data[i + 1], data[i + 2]]
    const wave =
      1.6 * Math.sin(x * 0.045 + 1) + 0.7 * Math.sin(x * 0.11 + z * 0.1)
    data[i + 7] = Math.hypot(z - 9 + wave, y + 22) / GRAIN
  }
  return mesh
}
