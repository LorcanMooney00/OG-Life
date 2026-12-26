import type { Mesh } from '../../../geometry'
import { chance } from '../fir'
import { fruit } from './colours'
import { baked } from './pastry'
import { around, skin } from './skin'
import { star } from './star'

/** How wide a pie is at its foot and at its edge, and how high that is. */
const FOOT = 18.5
const EDGE = 23.4
const HIGH = 15.5
/** So often it was pressed with a thumb, all the way round. */
const DENTS = 14

/** The pastry of a mince pie. One that lies flat shows less of itself, and is made of less. */
export function crust(mesh: Mesh, seed: number, isFlat: boolean) {
  side(mesh, seed)
  edge(mesh, seed, isFlat ? [3, 4] : [4, 5])
  star(mesh, HIGH + 0.4, { seed, cells: isFlat ? [40, 4] : [60, 5] })
}

/** Its side, which got its shape from a tin. */
function side(mesh: Mesh, seed: number) {
  const up = [0, 0.12, 0.5, 1]
  skin(
    mesh,
    [30, up.length - 1],
    (u, row) => {
      const r = FOOT + (EDGE - 0.8 - FOOT) * up[row]
      return around(u * Math.PI * 2, row ? r : r - 1.4, HIGH * up[row])
    },
    (u, row) => {
      const cloud = 0.1 * Math.sin(u * Math.PI * 10 + seed)
      return [baked(0.92 - 0.26 * up[row] + cloud), 0.4 + 0.6 * up[row]]
    },
  )
}

/** Its edge, palest where it stands out between two dents. */
function edge(mesh: Mesh, seed: number, [each, rows]: [number, number]) {
  const columns = DENTS * each
  const out = (u: number) => 0.5 + 0.5 * Math.cos(u * Math.PI * 2 * DENTS)
  skin(
    mesh,
    [columns, rows],
    (u, row) => {
      const a = Math.PI * (-0.15 + (1.1 * row) / rows)
      const r = EDGE - 1.2 + (2.4 + 0.8 * out(u)) * Math.cos(a)
      const y = HIGH + 0.4 + (1.7 + 1.4 * out(u)) * Math.sin(a)
      return around(u * Math.PI * 2, r, y)
    },
    (u, row, up) => {
      const pale = (0.2 + 0.28 * out(u)) * up
      const luck = 0.1 * chance(u * columns, row + seed)
      const open = 0.62 + 0.38 * out(u) - (row === rows ? 0.35 : 0)
      return [baked(0.7 - pale + luck), open]
    },
  )
}

/** What is in it: raisins and currants, dark and sticky. */
export function filling(mesh: Mesh, seed: number) {
  const columns = 22
  const inwards = [1, 0.84, 0.68, 0.4, 0]
  const lump = (u: number, row: number) => chance(u * columns, row + seed)
  skin(
    mesh,
    [columns, inwards.length - 1],
    (u, row) => {
      const r = inwards[row] * (EDGE - 2.4)
      return around(u * Math.PI * 2, r, HIGH - 1.4 + 2.6 * lump(u, row))
    },
    (u, row) => [fruit(1.1 * lump(u, row)), 0.7 + 0.4 * lump(u, row)],
  )
}
