import type { Mesh } from '../../../geometry'
import { chance } from '../fir'
import { baked } from './colours'
import { around, skin } from './skin'

/** From its middle to its tips, and to the corners between those. */
const [TIP, WAIST] = [20.4, 10.6]
const HALF = Math.PI / 5
/** From its cut edge to its middle: how far out each row is, and how baked. */
const inwards = [1, 0.97, 0.86, 0.6, 0.3]
const crust = [0.9, 0.62, 0.3]

/** How far out it goes that way. Its tips are a little blunt, as dough is. */
function reach(turn: number) {
  const a = Math.abs(((turn + HALF) % (2 * HALF)) - HALF)
  const line =
    (TIP * WAIST * Math.sin(HALF)) /
    (TIP * Math.sin(a) + WAIST * Math.sin(HALF - a))
  return Math.min(line, TIP * 0.95)
}

/** A star of pastry on top, risen a little and dusted with sugar. */
export function star(
  mesh: Mesh,
  low: number,
  { seed, cells: [columns, rows] }: { seed: number; cells: [number, number] },
) {
  const out = (row: number) => (row === rows ? 0 : inwards[row])
  skin(
    mesh,
    [columns, rows],
    (u, row) => {
      const turn = u * Math.PI * 2
      const y = low + 3.8 * Math.sqrt(1 - out(row) ** 5)
      return around(turn, reach(turn) * out(row), y)
    },
    (u, row) => {
      const bare = 0.26 * chance(u * columns, row * 3 + seed) ** 2
      return [baked((crust[row] ?? 0.05) + bare), row ? 1 : 0.6]
    },
  )
}
