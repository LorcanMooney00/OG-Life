import { Mesh, STRIDE, type Point } from '../../../geometry'
import { WOOD } from '../../../kinds'
import type { Part } from '../../shapes'
import { turned, type Outline } from '../candlesticks/turned'
import { firelit } from '../lantern/flame'
import { DEEP } from './round'

/** Low, with a round lip, from the shelf up. */
const outline: Outline = [
  [87, 0],
  [93, 0.8],
  [96, 2.8],
  [97, 5.2],
  [96.2, 7.4],
  [94, 8.6],
  [91.6, 8.2],
  [87, 7],
  [0, 6.6],
]

/** A plate of dark walnut, polished, with its grain running around it. */
export function plate(lights: Point[]): Part {
  const mesh = turned(new Mesh(), outline, [0, 0, 0], 48, 2)
  const { data } = mesh
  for (let i = 0; i < data.length; i += STRIDE) {
    const turn = Math.atan2(data[i], data[i + 2])
    data[i + 2] *= DEEP
    data[i + 6] = 0.5 + turn * 0.12
    data[i + 7] = 0.35 + data[i + 1] * 0.006
    data[i + 8] = 0.8
  }
  for (const at of lights) firelit(mesh, at, { bright: 3, near: 60 })
  // Under the fir it is dark.
  for (let i = 0; i < data.length; i += STRIDE) {
    const out = Math.hypot(data[i], data[i + 2] / DEEP)
    data[i + 8] *= Math.min(1, Math.max(0.1, (out - 82) / 10))
  }
  return { mesh, kind: WOOD, art: 'wood', colour: '#6a3c17', grainScale: 1.5 }
}
