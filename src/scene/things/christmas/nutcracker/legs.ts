import { clamp } from '../../../easing'
import { place, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { skin } from '../globe/forms'
import { gleam, turned, type Outline } from './turned'
import { worn } from './wear'

/** How far each leg is from the middle, and how far its foot points outwards. */
export const HIP = 13.5
const OUTWARDS = 16
/** How high the base is that he stands on. */
export const GROUND = 16

const base: Outline = [
  [41, 0],
  [43, 1.2],
  [43.8, 3.8],
  [43, 6.4],
  [40.6, 7.8],
  [38.4, 8.2],
  [38, 10.4],
  [39.6, 11.2],
  [40, 13],
  [39.2, 15],
  [37, GROUND],
  [0, GROUND],
]
const boot: Outline = [
  [8.2, GROUND + 6],
  [8.1, GROUND + 13],
  [8.9, GROUND + 23],
  [10.3, GROUND + 34],
  [10.9, GROUND + 43],
]
const leg: Outline = [
  [9.6, GROUND + 43],
  [10.2, GROUND + 52],
  [11.8, GROUND + 66],
  [12.8, GROUND + 80],
  [12.8, GROUND + 91],
]

/** Half as wide as his foot is, this far from its heel to its toe. */
const wide = (t: number) =>
  (7.4 + 3 * Math.sin(Math.PI * Math.max(0, t - 0.2) ** 0.9) ** 2) *
  Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 4))
const along = (t: number) => -9 + 28 * t

/** A round toe, and a sole that stands out a little. */
function foot(mesh: Mesh) {
  /** Around its edge, once from the toe and back. */
  const edge = (u: number) => {
    const t = 0.5 + 0.5 * Math.cos(u * Math.PI * 2)
    return [Math.sign(u - 0.5) * wide(t), along(t), t]
  }
  const top = (m: Mesh) =>
    skin(m, [18, 5], (u, v) => {
      const [x, z, t] = edge(1 - u)
      const a = v * Math.PI * 0.5
      const [out, up] = [Math.cos(a) ** 0.8, Math.sin(a) ** 0.9]
      return [x * out, 1.8 + (12 - 4.4 * t * out) * up, 1 + (z - 1) * out]
    })
  const sole = (m: Mesh) =>
    skin(m, [18, 1], (u, v) => {
      const [x, z] = edge(1 - u)
      return [x * 1.09, 0.1 + 1.9 * v, 1 + (z - 1) * 1.05]
    })
  add(mesh, top, { tone: 'hide0' })
  add(mesh, sole, { tone: 'bark1' })
}

/** What he stands on, and his legs in their boots. */
export function legs(mesh: Mesh) {
  turned(mesh, base, { tone: 1 })
  worn(mesh, { at: [39.6, 14.2], faces: 0.6 }, [
    [-0.95, 4, 0.5],
    [-0.5, 1.4, 0.8],
    [-0.12, 10, 0.45],
    [0.62, 5, 0.6],
    [0.8, 1.2, 0.8],
  ])
  worn(mesh, { at: [43.8, 4.2], faces: 0.2 }, [
    [-0.7, 8, 0.5],
    [-0.38, 1.6, 0.9],
    [0.4, 3, 0.7],
    [1, 7, 0.5],
  ])
  for (const side of [-1, 1]) {
    const at: Point = [side * HIP, 0, 0]
    // It is dark under his coat.
    const open = (_: number, y: number) => 1 - 0.75 * clamp((y - 84) / 20)
    turned(mesh, leg, { tone: 'fir0', at, steps: 16, open })
    turned(mesh, boot, { tone: 'hide0', at, steps: 16, open: gleam })
    add(mesh, foot, {
      to: place([side * HIP, GROUND, 0], 1, side * OUTWARDS),
    })
  }
}
