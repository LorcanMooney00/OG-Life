import { apply, Mesh, place, type Point } from '../../../geometry'
import { move } from '../../shapes'
import { fir, type Fir } from './firs'
import { paint, seen } from './forms'
import { ground, groundAt, steps } from './ground'
import { FIRE, fire, hearth } from './hearth'
import { light, type Light, type Where } from './light'
import { loft, PANE } from './loft'
import { FRONT, HEARTH, OUTER } from './plan'
import { roof, stack } from './roof'
import { CHAIR, furniture, LAMP, ROCKER, sideWindow } from './room'
import { above, below, frame } from './shell'

/** How it is turned, so that its right side is in sight. */
export const TURN = -17
/** Square to the lamp over the shelf, so that none of its light counts. */
const ASIDE: Point = [0.934, 0, 0.356]

const firs: (Fir & { at: [x: number, z: number] })[] = [
  { at: [-49, -34], tall: 95, seed: 1, wide: 0.17 },
  { at: [-60, 6], tall: 58, seed: 2, wide: 0.24 },
  { at: [-43, 32], tall: 34, seed: 3, wide: 0.27 },
  { at: [-12, -54], tall: 92, seed: 4, wide: 0.2, from: 0.5 },
  { at: [42, -44], tall: 80, seed: 5, wide: 0.2, from: 0.4 },
  { at: [63, -28], tall: 93, seed: 6, wide: 0.2 },
  { at: [73, 2], tall: 50, seed: 7, wide: 0.22 },
  { at: [58, 26], tall: 43, seed: 8, wide: 0.27 },
]

/** Where the light of the fire is felt from: before the hearth. */
const glowing: Point = [FIRE[0], FIRE[1] + 2, FIRE[2] + 5]
const indoors: Light[] = [
  { at: glowing, bright: 52, near: 7.5 },
  { at: [LAMP[0], LAMP[1] - 1, LAMP[2] + 3], bright: 13, near: 7 },
]
const upstairs: Light[] = [
  { at: [PANE[0], PANE[1], PANE[2] + 5], bright: 16, near: 8 },
  { at: [4, 24, 4], bright: 1.6, near: 16 },
]
const ahead: Point = [0, 0, 1]
/** The open front, as if it were a row of lights, and the windows at the sides. */
const out: Light[] = [
  { at: [-27, -20, FRONT + 1], bright: 9, near: 15, way: ahead },
  { at: [-14, -20, FRONT + 1], bright: 20, near: 15, way: ahead },
  { at: [HEARTH - 7, -20, FRONT + 1], bright: 46, near: 16, way: ahead },
  { at: [HEARTH + 7, -20, FRONT + 1], bright: 42, near: 16, way: ahead },
  { at: [28, -20, FRONT + 1], bright: 11, near: 15, way: ahead },
  { at: [0, 16, FRONT + 1], bright: 14, near: 17, way: ahead },
  { at: [OUTER + 1, -14, -6], bright: 40, near: 16, way: [1, 0, 0] },
  { at: [-OUTER - 1, -14, -6], bright: 24, near: 16, way: [-1, 0, 0] },
  // Up along the gable, and to the lower side of its beams.
  { at: [0, 0, 32], bright: 7, near: 26, way: [0, 1, 0] },
  { at: [HEARTH, -20, 8], bright: 7, near: 9 },
]

/** Hardly any of the evening's light gets in below the edge of the floor. */
const evening = (x: number, z: number) => {
  const near = ((z - 20) / 15) ** 2 + Math.max(0, (Math.abs(x) - 34) / 9) ** 2
  return 1 - 0.8 * Math.exp(-near)
}

const turned = place([0, 0, 0], 1, -TURN)
const facing = [0, 1, 2].map(
  (i) => turned[i] * ASIDE[0] + turned[8 + i] * ASIDE[2],
) as Point

/** What of each can be seen, in its own light, all around this point, or the rest. */
function lit(
  middle: Point,
  parts: [Mesh, Omit<Where, 'facing'>][],
  isRest?: boolean,
) {
  const all = new Mesh()
  for (const [part, where] of parts) {
    const start = all.data.length
    light(seen(part, all, isRest), { ...where, facing }, start)
  }
  move(all.data, 0, place(middle, 1, TURN))
  return all
}

const wood = firs.map(({ at: [a, b], ...how }) => {
  const [x, , z] = apply(turned, [a, 0, b])
  return { at: [x, z] as [number, number], ...how }
})
const feet = wood.map(({ at, tall }) => ({ at, wide: tall * 0.16 }))
const snow = (mesh: Mesh) => paint(mesh, 'snow', (m) => ground(m, feet))
const inTheCold = { lights: out, cold: evening, keeps: 0.3 }

/** The snow, the firs and what of the cabin is out in the cold. */
export function outside(middle: Point) {
  const mesh = snow(new Mesh())
  steps(mesh)
  for (const { at, ...how } of wood)
    fir(mesh, [at[0], groundAt(...at) - 1, at[1]], how)
  frame(mesh)
  roof(mesh)
  stack(mesh)
  sideWindow(mesh)
  return lit(middle, [[mesh, inTheCold]])
}
/** The snow along the back of the glass. */
export const snowBehind = (middle: Point) =>
  lit(middle, [[snow(new Mesh()), inTheCold]], true)

/** The two rooms, one over the other. */
export function inside(middle: Point) {
  const [room, attic] = [new Mesh(), new Mesh()]
  below(room)
  hearth(room)
  fire(room)
  furniture(room)
  above(attic)
  loft(attic)
  const blobs = [
    { at: CHAIR, r: 9.5 },
    { at: ROCKER, r: 6.5 },
  ]
  return lit(middle, [
    [room, { lights: indoors, blobs, room: 0.08 }],
    [attic, { lights: upstairs, room: 0.1 }],
  ])
}
