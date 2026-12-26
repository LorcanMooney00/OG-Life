import type { Mesh, Point } from '../../../geometry'
import { add } from '../../shapes'
import { skin } from '../globe/forms'
import { plume } from './hair'
import { turned, type Outline } from './turned'

/** Where it sits on his head, and where its lid is. */
export const RIM = 250
export const LID = RIM + 62

const crown: Outline = [
  [25, RIM],
  [26.8, RIM + 0.6],
  [26.8, RIM + 9],
  [27.3, RIM + 24],
  [28.6, RIM + 42],
  [30.6, RIM + 56],
  [31.4, LID - 1],
  [30.6, LID + 0.6],
  [28, LID + 1.4],
  [0, LID + 3.4],
]
/** How far out it is at a height. */
export function crownAt(y: number) {
  const i = crown.findIndex(([, high], n) => n > 2 && high >= y)
  const [[r, low], [r1, high]] = [crown[i - 1], crown[i]]
  return r + ((r1 - r) * (y - low)) / (high - low)
}
/** Its peak, from above and from below. */
function peak(mesh: Mesh) {
  for (const under of [0, 1])
    skin(mesh, [16, 4], (u, v): Point => {
      const turn = (under ? 1 - 2 * u : 2 * u - 1) * 1.3
      const long = 13 * Math.max(0, Math.cos(turn * 1.15)) ** 0.7
      const out = 1 - v
      const y = RIM + 1.6 - 5 * out ** 1.4 - under * 0.1 * long
      const r = 26 + long * out
      return [Math.sin(turn) * r, y, Math.cos(turn) * r]
    })
}

/** A tall hat with a peak, and a plume that stands up in front. */
export function hat(mesh: Mesh) {
  turned(mesh, crown, { tone: 1 })
  add(mesh, peak, { tone: 'hide1' })
  plume(mesh, [0, LID - 2, 32])
}
