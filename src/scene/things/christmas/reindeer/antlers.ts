import type { Mesh } from '../../../geometry'
import { carve } from './carve'
import { limb, type Knot, type Limb } from './limb'

type Spot = [x: number, y: number, z: number, thick: number]
/** One of them, from its foot to its tip, and what branches off it. */
const beam: Spot[] = [
  [-67, 197, 2.4, 2],
  [-65, 203, 4, 3.4],
  [-60.6, 211, 7.4, 3.1],
  [-52.4, 222, 12.4, 2.8],
  [-46.4, 234, 16.6, 2.5],
  [-46.4, 246, 18, 2.1],
  [-52, 256, 16.6, 1.7],
  [-55.2, 259, 15, 1.1],
  [-56, 259.8, 14.7, 0.1],
]
const tines: Spot[][] = [
  [
    [-63.4, 206, 5.2, 0.4],
    [-67, 208, 6, 2.2],
    [-73.4, 213, 7, 1.9],
    [-78.4, 220.6, 7, 1.4],
    [-79.8, 224, 7, 0.1],
  ],
  [
    [-51.4, 223.4, 13, 0.4],
    [-54, 227, 14.4, 2.2],
    [-59, 234.4, 16.4, 1.8],
    [-62.6, 243, 17, 1.3],
    [-63.5, 246.4, 17, 0.1],
  ],
  [
    [-46.4, 236, 17, 0.4],
    [-43, 239.4, 18.4, 2.1],
    [-37.6, 246, 20.4, 1.8],
    [-34.6, 254, 21, 1.3],
    [-34.1, 257.4, 21, 0.1],
  ],
]

/** Both of them, which grow out of its head. */
export function antlers(mesh: Mesh, head: Limb) {
  for (const side of [-1, 1]) {
    const grown = (spots: Spot[], fine = 2) =>
      limb(
        spots.map(([x, y, z, r]): Knot => [x, y, z * side, r, r]),
        fine,
      )
    const main = grown(beam, 3)
    const heart: [number, number] = [-3, -9]
    const thin = { heart, dim: side < 0 ? 0.45 : 0 }
    carve(mesh, main, { sides: 7, joins: [head], round: 3, ...thin })
    for (const tine of tines)
      carve(mesh, grown(tine), { sides: 6, joins: [main], round: 2, ...thin })
  }
}
