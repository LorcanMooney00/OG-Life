import type { Mesh } from '../../../geometry'
import { carve } from './carve'
import { limb, type Knot, type Limb } from './limb'

type Spot = [x: number, y: number, z: number, thick: number]
/** One of them, from its foot to its tip, and what branches off it. */
const beam: Spot[] = [
  [-67, 197, 2.4, 1.6],
  [-65, 203, 4, 2.8],
  [-60.6, 211, 7.4, 2.5],
  [-52.4, 222, 12.4, 2.3],
  [-46.4, 234, 16.6, 2],
  [-46.4, 246, 18, 1.7],
  [-52, 256, 16.6, 1.3],
  [-55.4, 259.4, 15, 0.7],
  [-56, 260, 14.7, 0.1],
]
const tines: Spot[][] = [
  [
    [-63.4, 206, 5.2, 0.4],
    [-67, 208, 6, 1.8],
    [-73.4, 213, 7, 1.5],
    [-78.4, 220.6, 7, 1],
    [-79.6, 223.6, 7, 0.1],
  ],
  [
    [-51.4, 223.4, 13, 0.4],
    [-54, 227, 14.4, 1.8],
    [-59, 234.4, 16.4, 1.4],
    [-62.6, 243, 17, 1],
    [-63.4, 246, 17, 0.1],
  ],
  [
    [-46.4, 236, 17, 0.4],
    [-43, 239.4, 18.4, 1.7],
    [-37.6, 246, 20.4, 1.4],
    [-34.6, 254, 21, 1],
    [-34.2, 257, 21, 0.1],
  ],
]

/** Both of them, which grow out of its head. */
export function antlers(mesh: Mesh, head: Limb) {
  for (const side of [-1, 1]) {
    const grown = (spots: Spot[]) =>
      limb(
        spots.map(([x, y, z, r]): Knot => [x, y, z * side, r, r]),
        2,
      )
    const main = grown(beam)
    const thin = { heart: [-3, -9] as [number, number] }
    carve(mesh, main, { sides: 7, joins: [head], round: 3, ...thin })
    for (const tine of tines)
      carve(mesh, grown(tine), { sides: 6, joins: [main], round: 2, ...thin })
  }
}
