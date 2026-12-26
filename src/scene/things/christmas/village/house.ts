import type { Tone } from '../../../bricks/palette'
import { apply, type Matrix, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { block, skin } from './forms'
import { glow } from '../lights'
import { pane } from './shine'

/** Half as wide and as long as it is, and how high its walls and its ridge are. */
const [WIDE, LONG, WALL, RIDGE] = [19, 23, 21, 41]
const slope = (RIDGE - WALL) / WIDE

type Meshes = { small: Mesh; snow: Mesh; shine: Mesh }

/** A tiny house with its lights on. It stands on y = 0 with its door to z. */
export function house({ small, snow, shine }: Meshes, to: Matrix) {
  const box = (from: Point, till: Point, tone: Tone) =>
    add(small, (m) => block(m, from, till), { tone, to })
  const gable = (inset: number): [number, number][] => [
    [-WIDE + inset, -6],
    [WIDE - inset, -6],
    [WIDE - inset, WALL],
    [0, RIDGE - inset],
    [-WIDE + inset, WALL],
  ]
  add(small, (m) => m.slab(gable, -LONG, LONG, 0.4, () => [0, 0]), {
    ...{ tone: 'ruby', to },
  })
  for (const x of [-WIDE, WIDE])
    for (const z of [-LONG, LONG])
      box([x - 1.2, -6, z - 1.2], [x + 1.2, WALL, z + 1.2], 'cream')
  // The boards along the edge of the roof, under the snow.
  for (const side of [-1, 1])
    add(
      small,
      (m) =>
        m.slab(
          () => {
            const eave = WIDE + 5
            const board: [number, number][] = [
              [0, RIDGE],
              [side * eave, RIDGE - eave * slope],
              [side * eave, RIDGE - eave * slope + 2.4],
              [0, RIDGE + 2.4],
            ]
            return side > 0 ? board.reverse() : board
          },
          -LONG - 4,
          LONG + 4,
          0,
          () => [0, 0],
        ),
      { tone: 'cream', to },
    )
  roof(snow, to)

  // The door, with a step in front of it.
  box([-5.4, -1, LONG], [5.4, 16.4, LONG + 0.9], 'cream')
  box([-4, -1, LONG], [4, 15, LONG + 1.4], 3)
  add(snow, (m) => m.box([-6, -4, LONG], [6, 0.8, LONG + 5], 0.8, 90), { to })

  const front = (x: number, y: number, z: number): Point => [x, y, z + LONG]
  const right = (x: number, y: number, z: number): Point => [z + WIDE, y, -x]
  const window_ = (
    on: typeof front,
    [x, y]: [number, number],
    [w, h]: [number, number],
  ) => {
    const piece = (a: Point, b: Point, mesh: Mesh, tone?: Tone) => {
      const [p, q] = [on(...a), on(...b)]
      const low = p.map((n, i) => Math.min(n, q[i])) as Point
      const high = p.map((n, i) => Math.max(n, q[i])) as Point
      add(mesh, (m) => block(m, low, high), { tone, to })
    }
    const [l, r, b, t] = [x - w, x + w, y - h, y + h]
    piece([l - 1.2, b - 1.2, 0], [r + 1.2, t + 1.2, 0.7], small, 'cream')
    piece([l, b, 0], [r, t, 0.9], small, 'gold1')
    pane(shine, [
      ...[on(l, b, 1), on(r, b, 1), on(r, t, 1), on(l, t, 1)].map((p) =>
        apply(to, p),
      ),
    ])
    piece([x - 0.45, b, 0], [x + 0.45, t, 1.5], small, 'cream')
    piece([l, y - 0.45, 0], [r, y + 0.45, 1.5], small, 'cream')
    piece([l - 1.8, b - 2, 0], [r + 1.8, b - 0.4, 2.2], snow)
    glow(shine, apply(to, on(x, y, 8)), 20)
  }
  window_(front, [-11.8, 9.5], [2.9, 3.9])
  window_(front, [11.8, 9.5], [2.9, 3.9])
  window_(front, [0, 26], [3, 3.6])
  window_(right, [-10.5, 10], [4.2, 4.4])
  window_(right, [10.5, 10], [4.2, 4.4])

  box([-13, 28, -13], [-5, 51, -5], 'bark3')
  add(snow, (m) => m.box([-14, 50, -14], [-4, 54, -4], 1.6, 90), { to })
}

/** Snow on the roof, thick and round at its edges. */
function roof(snow: Mesh, to: Matrix) {
  const eave = WIDE + 6.5
  const at = (u: number, v: number): Point => {
    const end = Math.min(u, 1 - u)
    // Its edges are round: hardly any snow there, and soon all of it.
    const full = Math.sqrt(Math.min(1, 0.08 + end * 9))
    const x = (v * 2 - 1) * eave
    const edge = Math.sqrt(Math.max(0, 1 - Math.abs(v * 2 - 1) ** 9))
    const wave = 1 + 0.16 * Math.sin(u * 11 + x * 0.12) * (Math.abs(x) / eave)
    // The ridge itself is snowed over, so it is not sharp either.
    const top = RIDGE + 3.4 - slope * (Math.sqrt(x * x + 14) - 1.6)
    return [
      x * (0.985 + 0.015 * full),
      top - 2.6 + 6.2 * full * edge * wave,
      (0.5 - u) * 2 * (LONG + 5.5),
    ]
  }
  add(snow, (m) => skin(m, [10, 16], (u, v) => at(1 - u, v)), { to })
}
