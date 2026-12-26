import type { Matrix, Mesh } from '../../../geometry'
import { add } from '../../shapes'
import type { Outline } from './wood'

/** A small piece that was turned on a lathe, with its axis upright until `to` moves it. */
export const spun = (
  mesh: Mesh,
  outline: Outline,
  { to, steps = 28 }: { to: Matrix; steps?: number },
) => add(mesh, (m) => m.lathe(outline, 0, 0, 0, steps), { to })
