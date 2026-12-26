import { apply, Mesh, place, STRIDE, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { fir, type Fir } from './firs'
import { copy, paint, seen } from './forms'
import { ground, groundAt, steps, type Foot } from './ground'
import { FIRE, fire, hearth } from './hearth'
import { light, type Light } from './light'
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
  { at: [-46, -32], tall: 95, seed: 1, wide: 0.17 },
  { at: [-60, 6], tall: 58, seed: 2, wide: 0.24 },
  { at: [-43, 32], tall: 34, seed: 3, wide: 0.27 },
  { at: [-12, -54], tall: 92, seed: 4, wide: 0.2, from: 0.5 },
  { at: [42, -44], tall: 80, seed: 5, wide: 0.2, from: 0.4 },
  { at: [63, -28], tall: 93, seed: 6, wide: 0.17 },
  { at: [73, 2], tall: 50, seed: 7, wide: 0.22 },
  { at: [58, 26], tall: 43, seed: 8, wide: 0.27 },
]

/** Where the light of the fire is felt from: before the hearth. */
const glowing: Point = [FIRE[0], FIRE[1] + 2, FIRE[2] + 5]
const indoors: Light[] = [
  { at: glowing, bright: 17, near: 12 },
  { at: [LAMP[0], LAMP[1] - 2, LAMP[2] + 3], bright: 7, near: 10 },
]
const upstairs: Light[] = [
  { at: [PANE[0], PANE[1], PANE[2] + 5], bright: 8, near: 11 },
  { at: [4, 26, 2], bright: 3.2, near: 16 },
]
const ahead: Point = [0, 0, 1]
/** The open front, as if it were a row of lights, and the windows at the sides. */
const out: Light[] = [
  { at: [-28, -17, FRONT + 1], bright: 6, near: 21, way: ahead },
  { at: [-15, -17, FRONT + 1], bright: 11, near: 21, way: ahead },
  { at: [HEARTH - 6, -17, FRONT + 1], bright: 26, near: 21, way: ahead },
  { at: [HEARTH + 8, -17, FRONT + 1], bright: 21, near: 21, way: ahead },
  { at: [29, -17, FRONT + 1], bright: 7, near: 21, way: ahead },
  { at: [0, 16, FRONT + 1], bright: 9, near: 22, way: ahead },
  { at: [OUTER + 1, -14, -6], bright: 9, near: 18, way: [1, 0, 0] },
  { at: [-OUTER - 1, -14, -6], bright: 9, near: 18, way: [-1, 0, 0] },
]

/** A cabin in the snow, small enough to be all around this point. */
export function cabin(middle: Point) {
  const turned = place([0, 0, 0], 1, -TURN)
  const [outside, room, attic] = [new Mesh(), new Mesh(), new Mesh()]
  const wood = firs.map(({ at: [a, b], ...how }) => {
    const [x, , z] = apply(turned, [a, 0, b])
    return { at: [x, z] as [number, number], ...how }
  })
  paintGround(
    outside,
    wood.map(({ at, tall }) => ({ at, wide: tall * 0.16 })),
  )
  for (const { at, ...how } of wood)
    fir(outside, [at[0], groundAt(...at) - 1, at[1]], how)
  frame(outside)
  roof(outside)
  stack(outside)
  sideWindow(outside)
  below(room)
  hearth(room)
  fire(room)
  furniture(room)
  above(attic)
  loft(attic)

  const facing = [0, 1, 2].map(
    (i) => turned[i] * ASIDE[0] + turned[8 + i] * ASIDE[2],
  ) as Point
  const blobs = [
    { at: CHAIR, r: 9.5 },
    { at: ROCKER, r: 6.5 },
  ]
  light(outside, { lights: out, cold: 1, facing, keeps: 0.3 })
  light(room, { lights: indoors, blobs, room: 0.3, facing })
  light(attic, { lights: upstairs, room: 0.3, facing })
  const all = copy(copy(seen(outside), seen(room)), seen(attic))
  return add(new Mesh(), (m) => copy(m, all), { to: place(middle, 1, TURN) })
}

function paintGround(mesh: Mesh, feet: Foot[]) {
  const [wood, snow] = [new Mesh(), new Mesh()]
  steps(wood, snow)
  ground(snow, feet)
  void STRIDE
  for (const [part, tone] of [
    [wood, 'board0'],
    [snow, 'snow'],
  ] as const)
    paint(mesh, tone, (m) => copy(m, part))
}
