import { clamp } from '../../easing'
import {
  place,
  STRIDE,
  type Matrix,
  type Mesh,
  type Point,
} from '../../geometry'
import { block } from '../christmas/block'
import { add } from '../shapes'
import { onBeech } from './art'

/** It leans back by this many degrees, and its front legs stand this far to the front. */
const LEANS = 12
const AHEAD = 30
/** All that leans is made upright, with its front at 0. This moves it. */
export const leaning = place([0, 0, AHEAD], 1, 0, -LEANS)

/** Where the front legs begin and end, to either side of the middle, and how far up. */
const [FOOT, HEAD, TALL] = [64, 9, 246]
/** The ledge that the canvas stands on: how high, how long to either side and how deep. */
export const LEDGE = 57
const [LONG, DEEP] = [70, 24]

const degrees = 180 / Math.PI

/** Sawn wood from one corner to the other. `row` is the board that it is sawn from. */
function plank(
  mesh: Mesh,
  from: Point,
  to: Point,
  { row = 0, round = 1.6 }: { row?: number; round?: number } = {},
) {
  const { size } = mesh
  const half = from.map((n, i) => (to[i] - n) / 2) as Point
  const middle = from.map((n, i) => n + half[i]) as Point
  const back = half.map((n) => -n) as Point
  add(mesh, (m) => block(m, back, half, { round, edges: 1.12 }), {
    to: place(middle),
  })
  for (let i = size; i < mesh.size; i++) {
    const at = i * STRIDE + 6
    // The block says how far along it a spot is, and how far across.
    const [along, across] = [mesh.data[at] * 90, mesh.data[at + 1] * 90]
    const down = clamp((row + 0.5) / 4 + across / 32)
    mesh.data.set(onBeech(0.5 + along / 256, down), at)
  }
}

/** The easel without its screws, for a canvas that goes up to `top` and to the front as far
 * as `face`. */
export function frame(mesh: Mesh, top: number, face: number) {
  add(
    mesh,
    (m) => {
      const aside = Math.atan2(FOOT - HEAD, TALL) * degrees
      for (const way of [-1, 1])
        add(
          m,
          (leg) => plank(leg, [-4, -3, -7], [4, TALL + 4, 0], { row: way + 1 }),
          {
            to: place([way * FOOT, 0, 0], 1, 0, 0, way * aside),
          },
        )
      // The post in the middle, and what holds the three together.
      plank(m, [-4.5, 34, -6], [4.5, TALL + 16, 1], { row: 1 })
      plank(m, [-17, TALL - 10, -8.5], [17, TALL + 5, 2.5], {
        row: 0,
        round: 2.4,
      })
      // The ledge, with a lip that keeps the canvas on it.
      plank(m, [-LONG, LEDGE - 8, 0.5], [LONG, LEDGE, DEEP], { row: 3 })
      plank(m, [-LONG, LEDGE - 2, DEEP - 5], [LONG, LEDGE + 3.4, DEEP - 1.4], {
        row: 2,
      })
      // What slides down the post, and holds the canvas from above.
      plank(m, [-9, top + 0.4, -1], [9, top + 8, face + 2], { row: 2 })
      plank(m, [-10, top - 5, face + 0.4], [10, top + 9, face + 5], { row: 1 })
    },
    { to: leaning },
  )
  add(mesh, (leg) => plank(leg, [-4.5, -3, -4], [4.5, 240, 3], { row: 1 }), {
    to: behind(),
  })
  level(mesh)
}

/** From the shelf behind the easel to its head. */
function behind(): Matrix {
  const [up, back] = [Math.cos(LEANS / degrees), Math.sin(LEANS / degrees)]
  const top = AHEAD - TALL * back - 9 * up
  const foot = -70
  const turn = Math.atan2(top - foot, TALL * up) * degrees
  return place([0, 0, foot], 1, 0, turn)
}

/** The legs are sawn off where they stand on the shelf. */
function level({ data }: Mesh) {
  for (let i = 1; i < data.length; i += STRIDE) data[i] = Math.max(0, data[i])
}
