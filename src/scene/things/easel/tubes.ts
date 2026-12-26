import {
  place,
  STRIDE,
  type Matrix,
  type Mesh,
  type Point,
} from '../../geometry'
import { block } from '../christmas/block'
import { add } from '../shapes'
import { onSkin, spotOf, type Plain } from './art'
import { LONG, ROUND, squeezed } from './squeezed'

type Outline = [out: number, along: number][]
const shoulder: Outline = [
  [ROUND, 0],
  [ROUND - 0.4, 1.4],
  [3.4, 3.4],
]
const top: Outline = [
  [3.4, 3],
  [5.4, 3.2],
  [5.6, 4],
  [5, 12],
  [4.4, 12.7],
  [0, 12.9],
]

type Options = {
  /** How far its end is bent to one side. */
  bend?: number
  cap?: Plain
}

/** A used tube of paint that lies along x on the shelf, with its cap to the left. `which`
 * is its skin. */
export function tubeOfPaint(
  mesh: Mesh,
  which: number,
  to: Matrix,
  { bend = 0, cap = 'cap' }: Options = {},
) {
  const onIt = onSkin(which)
  const draw = (m: Mesh) => {
    m.grid(16, 9, (u, v) => [
      ...squeezed(u, v, bend),
      ...onIt(v, u),
      // It lies on its lower side, where no light comes.
      0.35 + 0.65 * Math.min(1, 1.4 * Math.sin(Math.PI * u)),
    ])
    // The end is rolled up, as far as it is empty.
    const start = m.size
    const half = ROUND * Math.SQRT2
    const [from, till]: Point[] = [
      [LONG - 1.5, 0, bend - half],
      [LONG + 4, 4.6, bend + half],
    ]
    block(m, from, till, { round: 2 })
    colour(m, start, 'tin')
    const cone = place([0, ROUND, 0], 1, 0, 0, 90)
    for (const [outline, tone] of [
      [shoulder, 'tin'],
      [top, cap],
    ] as const) {
      const begin = m.size
      add(m, (one) => one.lathe(outline, 0, 0, 0, 14), { to: cone })
      colour(m, begin, tone)
    }
  }
  add(mesh, draw, { to })
}

/** Gives all since `start` one plain colour. */
function colour({ data, size }: Mesh, start: number, tone: Plain) {
  const spot = spotOf(tone)
  for (let i = start; i < size; i++) data.set(spot, i * STRIDE + 6)
}
