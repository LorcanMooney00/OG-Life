import type { Mesh } from '../../geometry'
import { turned, type Outline } from './turned'

/** Of walnut, where the legs come together. */
const block: Outline = [
  [6, 127, 0.4],
  [10, 128, 0.6],
  [12.4, 130.6],
  [14.4, 134.6],
  [15, 138.6],
  [14, 142],
  [12.6, 143.4, 0.6],
]
export const head = (mesh: Mesh) => turned(mesh, block, { from: 0.3 })

/** The plate on it, which shines at its edge only. */
const plate: Outline = [
  [12, 143, 0.4],
  [16, 143.2],
  [17.4, 144.2],
  [17.4, 145.4],
  [16, 146.6, 0.6],
  [12, 147.4, 0.4],
  [7, 148, 0.4],
]
/** And a drop below it, as a lamp has one. */
const drop: Outline = [
  [0, 113.6],
  [2.6, 114.4],
  [4, 116.6],
  [3.6, 119],
  [2.4, 121, 0.6],
  [3.4, 122.6],
  [6.6, 124.4],
  [7.4, 126],
  [6.8, 127.6],
]
export function plates(mesh: Mesh) {
  turned(mesh, plate, { steps: 28 })
  turned(mesh, drop, { steps: 14 })
}
