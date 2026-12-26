import { apply, place, type Mesh, type Point } from '../../../geometry'
import { TURN } from './cabin'
import { groundAt, STEPS } from './ground'
import { FIRE } from './hearth'
import { FLOOR } from './plan'

type Shade = {
  at: Point
  size: [number, number]
  /** How much darker it gets here once the light of the fire is at its lowest,
   * and how much its flames do. */
  by: [light: number, flames: number]
  /** Whether it lies on the ground. */
  isLow?: boolean
}
const turned = place([0, 0, 0], 1, TURN)
const out = STEPS.to - 4

/** From the hearth out through the open front of the cabin. */
const shades: Shade[] = [
  { at: apply(turned, FIRE), size: [17, 17], by: [0, 0.2] },
  { at: apply(turned, [0, FLOOR + 16, 8]), size: [58, 42], by: [0.11, 0] },
  {
    at: [STEPS.x, groundAt(STEPS.x, out) + 2, out],
    ...{ size: [52, 34], by: [0.1, 0], isLow: true },
  },
]

/** A fire can only be seen to flicker by its light. The picture has it at its
 * brightest, and these soft patches go over that, as dark as it is by now. */
export function flicker(mesh: Mesh) {
  for (const { at, size, by, isLow } of shades)
    mesh.grid(24, 1, (u, v) => {
      const a = u * Math.PI * 2
      const [x, y] = [Math.sin(a), Math.cos(a)]
      const spot: Point = [
        at[0] + v * x * size[0],
        at[1] + (isLow ? 0 : v * y * size[1]),
        at[2] + (isLow ? -v * y * size[1] : 0),
      ]
      return [spot, [...by, 0], v * x, v * y, 0]
    })
  return mesh
}
