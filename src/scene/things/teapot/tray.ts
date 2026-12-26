import { STRIDE, type Mesh, type Point } from '../../geometry'
import type { Outline } from '../outline'
import { down } from './bands'

const [HALF, DEEP, ROUND] = [96, 48, 22]
/** How high its lip is, and how high whatever stands on it. */
const HIGH = 7
export const FLOOR = 5
/** Its lip from the shelf up, over and down again to the floor. */
const LIP: Outline = [
  [-5, 0],
  [-1, 0.8],
  [0, 2.2],
  [0, HIGH - 1.2],
  [-1.1, HIGH],
  [-3, HIGH],
  [-4.2, HIGH - 0.9],
  [-5, FLOOR],
]
const BENDS = 7
/** Once around it: from where each corner is rounded, and which way that goes out. */
const around = Array.from({ length: 4 * (BENDS + 1) + 1 }, (_, i) => {
  const corner = Math.floor(i / (BENDS + 1)) % 4
  const a = ((corner + (i % (BENDS + 1)) / BENDS) * Math.PI) / 2
  return {
    x: (corner < 2 ? 1 : -1) * (HALF - ROUND),
    z: (corner % 3 ? -1 : 1) * (DEEP - ROUND),
    out: [Math.sin(a), Math.cos(a)],
  }
})

/** A low tray with round corners, with the shade under all that is `standing` on it. */
export function tray(
  mesh: Mesh,
  standing: [x: number, z: number, wide: number][],
) {
  const start = mesh.data.length
  const columns = around.length - 1
  mesh.grid(columns, LIP.length - 1, (u, v) => {
    const { x, z, out } = around[Math.round(u * columns)]
    const i = Math.round(v * (LIP.length - 1))
    const [wide, y] = LIP[i]
    const [a, b] = [LIP[Math.max(0, i - 1)], LIP[i + 1] ?? LIP[i]]
    const [run, rise] = [b[1] - a[1], a[0] - b[0]]
    const long = Math.hypot(run, rise) || 1
    const far = ROUND + wide
    return [
      [x + out[0] * far, y, z + out[1] * far],
      [(out[0] * run) / long, rise / long, (out[1] * run) / long],
      ...([0, 0, 0.45 + (0.55 * y) / HIGH] as const),
    ]
  })
  mesh.grid(columns, 1, (u, v) => {
    const { x, z, out } = around[Math.round(u * columns)]
    const [edge, side] = [x + out[0] * (ROUND - 5), z + out[1] * (ROUND - 5)]
    // Everything runs up to a line along its middle.
    const most = HALF - DEEP
    const middle = Math.max(-most, Math.min(most, edge))
    return v
      ? [[middle, FLOOR, 0], [0, 1, 0], 0, 0]
      : [[edge, FLOOR, side], [0, 1, 0], 0, 0, 0.7]
  })
  for (const [x, z, wide] of standing)
    mesh.grid(24, 2, (u, v) => {
      const a = u * Math.PI * 2
      const far = wide * [0.9, 1.15, 1.7][v * 2]
      const spot: Point = [x + far * Math.sin(a), FLOOR + 0.2, 0]
      spot[2] = z + far * Math.cos(a)
      return [spot, [0, 1, 0], 0, 0, [0.1, 0.5, 1][v * 2]]
    })
  // Its grain goes along it.
  const { data } = mesh
  for (let i = start; i < data.length; i += STRIDE) {
    const [x, y, z] = data.subarray(i, i + 3)
    data[i + 6] = x / 200 + 0.5
    data[i + 7] = down('wood', 0.46 + (z + y * 1.3) / 122)
  }
}
