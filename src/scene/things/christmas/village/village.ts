import { Mesh, place, STRIDE, type Point } from '../../../geometry'
import { fence } from './fence'
import { fir } from './firs'
import { ground, groundAt, path, type Foot } from './ground'
import { house } from './house'
import { pool } from './shine'

type Spot = [x: number, z: number]
const home: Spot = [13, -8]
const firs: { at: Spot; tall: number; seed: number }[] = [
  { at: [-43, -22], tall: 72, seed: 1 },
  { at: [60, -26], tall: 50, seed: 2 },
  { at: [-62, 14], tall: 32, seed: 3 },
]
/** From the door to the front. */
const trodden: Spot[] = [
  [1, 13],
  [-6, 26],
  [-9, 40],
  [-4, 58],
  [-10, 79],
]
/** Where the light of the windows falls on the snow. */
const lit: Spot[] = [
  [-9, 20],
  [8, 26],
  [38, 14],
  [48, -2],
]

/** A house on a hill in the snow, small enough to be all around this point. */
export function village([left, up, front]: Point) {
  const [small, snow, shine] = [new Mesh(), new Mesh(), new Mesh()]
  const on = ([x, z]: Spot, sunk = 0): Point => [x, groundAt(x, z) - sunk, z]
  const feet: Foot[] = [
    { at: home, wide: 20 },
    ...firs.map(({ at, tall }) => ({ at, wide: tall * 0.17 })),
  ]
  ground(snow, feet)
  path(snow, feet, trodden, 13)
  house({ small, snow, shine }, place(on(home, 1), 1, -32))
  for (const { at, ...how } of firs) fir([small, snow], on(at), how)
  fence([small, snow])
  for (const spot of lit) pool(shine, spot, 26, groundAt)

  for (const { data } of [small, snow, shine])
    for (let i = 0; i < data.length; i += STRIDE) {
      data[i] += left
      data[i + 1] += up
      data[i + 2] += front
    }
  return { small, snow, shine }
}
