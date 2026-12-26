import type { Mesh, Point } from '../../geometry'
import { HIGH, LOW, OVER, THICK, UNDER, WIDE } from './case'

/** How far to either side the opening of the case goes. */
export const ACROSS = WIDE - THICK
/** How far behind the edge of the case something in the opening goes on, for no gap to
 * show there. */
export const BEHIND = 4

/** From where to where something in the opening goes at `x`. */
export function span(x: number): [low: number, high: number] {
  const cut = (round: number) => {
    const r = round - THICK + BEHIND
    const past = Math.max(0, Math.abs(x) - WIDE + round)
    return r - Math.sqrt(Math.max(0, r * r - past * past))
  }
  const inset = THICK - BEHIND
  return [LOW + inset + cut(UNDER), HIGH - inset - cut(OVER)]
}

/** Less light gets in right beside the edge of the opening, and least of all under it. */
export function shade(x: number, y: number) {
  const near = (far: number, reach: number) =>
    1 - Math.exp(-Math.max(0, far) / reach)
  const over = near(HIGH - THICK - y, 10)
  const under = near(y - LOW - THICK + 5, 8)
  const aside = near(ACROSS - Math.abs(x), 8)
  return 0.2 + 0.8 * over * under * aside
}

/** A board in the opening from `x0` to `x1`, this far to the front. */
export function board(
  mesh: Mesh,
  [x0, x1]: [number, number],
  z: number,
  spot: (at: Point) => [u: number, v: number, open: number],
) {
  return mesh.grid(16, 14, (u, v) => {
    const x = x0 + (x1 - x0) * u
    const [low, high] = span(x)
    const at: Point = [x, low + (high - low) * v, z]
    return [at, [0, 0, 1], ...spot(at)]
  })
}
