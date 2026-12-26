import type { Mesh } from '../../geometry'
import { smooth, type Outline } from '../outline'
import { handle } from './handle'
import { loop, neck } from './joined'
import { thrown } from './thrown'

/** The fingers of whoever threw it have left soft ridges. */
const ridge = (high: number) =>
  0.2 * Math.sin(high * 0.72 + 1) * Math.min(1, Math.max(0, (high - 12) / 10))

export const belly = smooth([
  [25.4, 4.6],
  [32, 8.4],
  [41.6, 17.4],
  [47.4, 29.4],
  [48.4, 41],
  [45, 53],
  [37, 63.5],
  [28, 69.5],
  [25, 71],
]).map(([wide, high]): [number, number] => [wide + ridge(high), high])

/** Up from the ring it stands on to its mouth. */
const POT: Outline = [
  [23.6, 0],
  [25.4, 0.4],
  [26, 2.2],
  ...belly,
  [24.6, 72.6],
  [23, 73],
]
const DOME = smooth(
  [
    [23, 76.8],
    [15, 80.2],
    [6, 82.4],
    [4, 84],
    [4.6, 86.4],
    [7, 88.8],
    [7.4, 91.4],
    [5.4, 93.8],
  ],
  3,
)
const LID: Outline = [
  [23.6, 72.6],
  [25.6, 73.4],
  [26, 74.6],
  [25, 75.8],
  ...DOME,
  [2.6, 94.8],
  [0, 95],
]

/** The pot with its lid, its spout to the left, and the handle over it. */
export function pot(mesh: Mesh) {
  thrown(mesh, POT, 'pot', { steps: 44 })
  thrown(mesh, LID, 'lid', { steps: 32, seed: 2 })
  neck(mesh)
  for (const way of [-1, 1]) loop(mesh, way)
  handle(mesh)
}
