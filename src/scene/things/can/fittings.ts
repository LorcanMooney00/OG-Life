import { place, STRIDE, type Mesh, type Point } from '../../geometry'
import type { Outline } from '../outline'
import { add, curve, tube } from '../shapes'
import { spout } from '../spout'
import { MIDDLE, MOUTH, NECK } from './body'

/** From low in the belly up to its tip, in a long S. */
const NECKLINE = curve(
  [
    [MIDDLE + 30, 17, 0],
    [26, 23, 0],
    [44, 40, 0],
    [57, 73, 0],
    [66, 112, 0],
    [78, 150, 0],
    [100, 178, 0],
  ],
  7,
)
const STAY = curve(
  [
    [MIDDLE + NECK, MOUTH - 1, 0],
    [22, 75, 0],
    [42, 76, 0],
    [59, 80, 0],
  ],
  5,
)
/** From under the hood, over the top and down to the back of the belly. */
const RING = Array.from({ length: 49 }, (_, i): Point => {
  const a = (-0.62 + (i / 48) * 1.53) * Math.PI
  return [MIDDLE - 28 - 48 * Math.sin(a), 82 + 48 * Math.cos(a), 0]
})

/** Its lip, and back down inside. */
const LIP: Outline = [
  [4.4, 0.982],
  [4.8, 0.99],
  [4.4, 1],
  [3.2, 1],
  [2.8, 0.97],
  [0, 0.96],
]
/** Where the spout and the handle are soldered on. */
const COLLAR: Outline = [
  [9.6, 0.06],
  [12, 0.066],
  [12.6, 0.075],
  [11.8, 0.086],
  [8, 0.095],
]
const BOSS: Outline = [
  [7, 0],
  [6.4, 1.6],
  [4.4, 2.6],
  [0, 3],
]

/** The long spout with the stay that holds it, and the round handle. */
export function fittings(mesh: Mesh) {
  const start = mesh.data.length
  const side = Array.from({ length: 30 }, (_, i): [number, number] => {
    const far = i / 29
    return [3.1 + 7.4 * (1 - far) ** 2.4, far * 0.978]
  })
  spout(mesh, NECKLINE, [...side, ...LIP])
  tube(mesh, STAY, 1.5, 8)
  tube(mesh, RING, 3.1, 10)
  // They were rubbed along, not around as on the lathe.
  const { data } = mesh
  for (let i = start; i < data.length; i += STRIDE) {
    const [around, along] = [data[i + 6], data[i + 7]]
    data[i + 6] = along
    data[i + 7] = around * 0.3
  }
  spout(mesh, NECKLINE, COLLAR)
  add(mesh, (boss) => boss.lathe(BOSS, 0, 0, 0, 14), {
    to: place([MIDDLE - 38.4, 38, 0], 1, 0, 0, 78),
  })
}
