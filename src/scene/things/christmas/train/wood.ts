import { STRIDE, type Matrix, type Mesh, type Point } from '../../../geometry'
import { move } from '../../shapes'
import { block } from '../block'

/** How far from its axis, and how high. */
export type Outline = [number, number][]
type Piece = {
  /** Along which way its grain runs, before it is moved. */
  grain?: 0 | 1 | 2
  /** Where in the tree it was cut from, so that no two pieces look the same. */
  from?: number
  to?: Matrix
  /** How much light gets to a spot of it, before it is moved. */
  open?: (at: Point) => number
}
/** So many units go to one print of the wood. It is finer than that of the shelf. */
const PRINT = 330

/** Runs the grain right through a piece, and moves that to its place. */
function finish(
  { data }: Mesh,
  start: number,
  { grain = 0, from = 0, to, open }: Piece,
) {
  const [b, c] = [(grain + 1) % 3, (grain + 2) % 3]
  for (let i = start; i < data.length; i += STRIDE) {
    data[i + 6] = data[i + grain] / PRINT + from
    data[i + 7] = (1.2 * data[i + b] + 1.05 * data[i + c]) / PRINT + from * 1.7
    if (open) data[i + 8] *= open([data[i], data[i + 1], data[i + 2]])
  }
  if (to) move(data, start, to)
}

/** A board with rounded edges. */
export function sawn(
  mesh: Mesh,
  low: Point,
  high: Point,
  { round = 1.4, cells, ...piece }: Piece & { round?: number; cells?: Point },
) {
  const start = mesh.data.length
  block(mesh, low, high, { round, cells })
  finish(mesh, start, piece)
}

/** What was turned on a lathe, with its axis upright until it is moved. */
export function turned(
  mesh: Mesh,
  outline: Outline,
  { steps = 28, ...piece }: Piece & { steps?: number },
) {
  const start = mesh.data.length
  mesh.lathe(outline, 0, 0, 0, steps)
  finish(mesh, start, piece)
}

/** The same for any sheet that `draw` makes. */
export function planed(mesh: Mesh, draw: (mesh: Mesh) => void, piece: Piece) {
  const start = mesh.data.length
  draw(mesh)
  finish(mesh, start, piece)
}
