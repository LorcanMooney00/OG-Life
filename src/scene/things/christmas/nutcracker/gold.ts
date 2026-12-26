import { place, type Mesh, type Point } from '../../../geometry'
import { onArms } from './arms'
import { braid, cord, shoulder, stud } from './braid'
import { crownAt, LID, RIM } from './hat'
import { GROUND, HIP } from './legs'
import { ring, turned } from './turned'

/** Where the badge is on his hat, and how far its rays go. */
export const BADGE: Point = [0, RIM + 35, crownAt(RIM + 35)]
const RAYS = 16

/** Rays with a ridge down each of them, every other one long. */
function badge(mesh: Mesh) {
  const [x, y, z] = BADGE
  const corner = (i: number): Point => {
    const a = (i / (RAYS * 2)) * Math.PI * 2
    const out = i % 2 ? 5.4 : i % 4 ? 8.2 : 10.6
    return [x + Math.sin(a) * out, y + Math.cos(a) * out, z + 0.4]
  }
  for (let i = 0; i < RAYS * 2; i++) {
    const a = ((i + 0.5) / (RAYS * 2)) * Math.PI * 2
    const way = i % 2 ? 1 : -1
    const facing: Point = [
      0.7 * Math.sin(a + way * 1.2),
      0.7 * Math.cos(a + way * 1.2),
      0.71,
    ]
    for (const c of [corner(i + 1), corner(i), [x, y, z + 3] as Point])
      mesh.vertex(c, facing, 0.5, 0.5)
  }
  const to = place([x, y, z + 2.4], 1, 0, 90)
  turned(mesh, ring(3.4, 0, 1), { steps: 16, round: Math.PI, to })
}

/** Two cords that hang across his hat from one side to the other. */
function swag(mesh: Mesh) {
  for (const [low, high, thick] of [
    [17, 55, 1.3],
    [13.4, 55, 1.1],
  ]) {
    const line = Array.from({ length: 19 }, (_, i): Point => {
      const s = i / 9 - 1
      const y = RIM + low + ((high - low) * (Math.cosh(1.6 * s) - 1)) / 1.577
      const [r, turn] = [crownAt(y) + 0.2, s * 1.5]
      return [r * Math.sin(turn), y, r * Math.cos(turn)]
    })
    cord(mesh, line, thick)
  }
}

/** All that is gilt on him. */
export function gold(mesh: Mesh) {
  turned(mesh, ring(26.6, RIM + 2.6, 1.8))
  turned(mesh, ring(26.8, RIM + 8.2, 0.9))
  turned(mesh, ring(30.4, LID - 6.6, 0.9))
  turned(mesh, ring(31, LID - 1.4, 1.7))
  turned(mesh, ring(36.4, 107, 1.1))
  turned(mesh, ring(38.2, 9.4, 1.2))
  badge(mesh)
  swag(mesh)
  stud(mesh, [0, LID - 1, 31.4], 4)
  braid(mesh)
  onArms(mesh, (arm) => {
    shoulder(arm)
    turned(arm, ring(10, -57.4, 1.1), { steps: 16 })
  })
  for (const side of [-1, 1])
    turned(mesh, ring(10.5, GROUND + 43, 1.3), {
      ...{ at: [side * HIP, 0, 0], steps: 16 },
    })
}
