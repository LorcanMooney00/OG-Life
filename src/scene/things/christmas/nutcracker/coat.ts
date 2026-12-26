import type { Mesh } from '../../../geometry'
import { arms } from './arms'
import { gleam, turned, under, type Outline } from './turned'
import { worn } from './wear'

/** Down to the hem, and what one sees of it from below. */
const coat: Outline = [
  [10, 107],
  [33, 103.4],
  [35.6, 102.4],
  [36.8, 103.4],
  [36.8, 106],
  [34.6, 115],
  [31.4, 127],
  [28.8, 137],
  [28, 142],
  [28.6, 148],
  [30.4, 158],
  [31.6, 169],
  [31.4, 179],
  [29.2, 187],
  [24, 193.6],
  [16, 198],
]
const collar: Outline = [
  [17.6, 194],
  [18.4, 200],
  [18.8, 206],
]
const belt: Outline = [
  [28.4, 137.6],
  [29.9, 138],
  [29.6, 142],
  [29.9, 146],
  [28.6, 146.4],
]
/** His coat, his belt and his arms. */
export function body(mesh: Mesh) {
  // It is a little dark right under his belt, and right over it.
  const open = (_: number, y: number) => under(y, 139) * under(285 - y, 139)
  turned(mesh, coat, { tone: 'ruby', open })
  worn(mesh, { at: [36.9, 103.6], faces: -0.2 }, [
    [-0.85, 6, 0.45],
    [-0.6, 1.2, 0.7],
    [0.12, 9, 0.4],
    [0.42, 1.6, 0.6],
    [0.95, 4, 0.5],
  ])
  turned(mesh, collar, { tone: 1 })
  turned(mesh, belt, { tone: 'hide0', open: gleam })
  arms(mesh)
}

/** How far out his coat is at a height. */
export function coatAt(y: number) {
  const i = coat.findIndex(([, high], n) => n > 4 && high >= y)
  const [[r, low], [r1, high]] = [coat[i - 1], coat[i]]
  return r + ((r1 - r) * (y - low)) / (high - low)
}
