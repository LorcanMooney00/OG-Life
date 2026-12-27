import { Mesh, STRIDE } from '../../geometry'
import { GLASS } from '../../kinds'
import type { Part } from '../shapes'
import { rounded, type Outline } from './outline'

/** Its side, its neck, and up to its lip. */
export const GLASS_JAR = { round: 33, neck: 26.6, high: 111 }
/** How thick the floor of it is. */
export const FLOOR = 9
const { round, neck, high } = GLASS_JAR

/** From under it, over its shoulder and the thread for a lid, up to the lip. */
const outside: Outline = [
  [0, 1.4],
  [22, 1.4],
  [26, 0.2],
  [30, 0.6],
  [32.4, 3.4],
  [33, 8],
  [round, 16],
  [round, 44],
  [round, 70],
  [32.4, 76.5],
  [30.6, 82.5],
  [28.2, 87],
  [neck, 91],
  [neck, 94],
  [neck + 1.5, 95.6],
  [neck, 97.2],
  [neck, 99.4],
  [neck + 1.5, 101],
  [neck, 102.6],
  [neck + 0.2, 104.6],
  [neck + 1.9, 106],
  [neck + 2.2, 108],
  [neck + 1.2, 110.4],
  [neck - 0.6, high],
  [neck - 2, 110],
]
/** And down again on the inside, to the floor. */
const inside: Outline = [
  [neck - 2, 110],
  [neck - 2.4, 106],
  [neck - 2.4, 91],
  [26.4, 86],
  [29.6, 78],
  [30.6, 70],
  [30.6, 44],
  [30.6, 16],
  [29, 11.4],
  [24, FLOOR],
  [10, FLOOR - 0.6],
  [0, FLOOR - 0.6],
]

/** How much glass there is to look through, from 1 to 2: most in its floor and its lip. */
const thick = (y: number) =>
  1 +
  Math.max(
    Math.min(1, Math.max(0, (FLOOR + 3 - y) / 5)),
    0.7 * Math.min(1, Math.max(0, (y - 104) / 3)),
  )

/** Clear glass. A `grainScale` of 2 tells the light that it is a jar, see `clear`. */
export function glass(): Part {
  const mesh = new Mesh()
  for (const line of [inside, outside]) mesh.lathe(rounded(line), 0, 0, 0, 56)
  const { data } = mesh
  for (let i = 0; i < data.length; i += STRIDE) {
    const y = data[i + 1]
    data[i + 7] = y / high
    data[i + 8] = thick(y)
  }
  return { mesh, kind: GLASS, grainScale: 2 }
}
