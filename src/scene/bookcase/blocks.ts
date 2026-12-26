import type { Point } from '../geometry'
import type { Block } from '../light/crowd'
import { crownOf, FRONT as FRIEZE, OUT as OVER } from './crown'
import { FRONT as DRAWERS } from './drawers'
import { POST, type Case } from './joinery'
import { FRONT, OUT } from './sides'

/** The crown and the lowest moulding, as far as they matter here: how far forward they
 * come, how far out the one below goes, and how high they begin and end. */
const CROWN = { front: 84, high: 51 }
const BASE = { front: 60, out: 26, under: 15 }

/** What the parts around the shelves take light from those with, as plain blocks. */
export function blocksOf(k: number, body: Case): Block[] {
  const { end, rear, brow, under, low, foot } = body
  const { crown, reach } = crownOf(body)
  const [inner, outer] = [end - POST, end + OUT]
  const blocks: [Point, Point][] = [
    [
      [inner, low, rear],
      [outer, brow, FRONT],
    ],
    [
      [-outer, low, rear],
      [-inner, brow, FRONT],
    ],
    [
      [-end - OVER, brow, rear],
      [end + OVER, crown, FRIEZE],
    ],
    [
      [-end - reach, crown - CROWN.high, rear],
      [end + reach, crown, CROWN.front],
    ],
    [
      [-inner, low, rear],
      [inner, under, DRAWERS],
    ],
    [
      [-end - BASE.out, foot, rear],
      [end + BASE.out, low - BASE.under, BASE.front],
    ],
  ]
  return blocks.map(([from, to]) => {
    const [a, b] = [from, to].map((p) => p.map((n) => n * k) as Point)
    return { from: a, to: b }
  })
}
