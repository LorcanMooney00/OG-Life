import { cross, unit, type Mesh, type Point } from '../../../geometry'

/** How far from its axis, and how high. */
export type Outline = [r: number, y: number][]

/** The spot so far from an axis and so high, on the way that `turn` goes. */
export const around = (turn: number, r: number, y: number): Point => [
  Math.sin(turn) * r,
  y,
  Math.cos(turn) * r,
]

const between = ([a, b, c]: Point, [x, y, z]: Point): Point => [
  x - a,
  y - b,
  z - c,
]

/**
 * A sheet that goes right round something, bent into any shape. `at` says where each spot
 * is, `u` of the way round, and which way that faces follows from the ones beside it. `look`
 * says where its colour is, and how much light gets there.
 */
export function skin(
  mesh: Mesh,
  [columns, rows]: [number, number],
  at: (u: number, row: number) => Point,
  look: (u: number, row: number, up: number) => [colour: number, open: number],
) {
  const all: Point[] = []
  for (let row = 0; row <= rows; row++)
    for (let col = 0; col < columns; col++) all.push(at(col / columns, row))
  const spot = (col: number, row: number) =>
    all[
      Math.max(0, Math.min(rows, row)) * columns + ((col + columns) % columns)
    ]
  const along = (col: number, row: number) =>
    between(spot(col - 1, row), spot(col + 1, row))
  return mesh.grid(columns, rows, (u, v) => {
    // The last column is the first one again.
    const col = Math.round(u * columns) % columns
    const row = Math.round(v * rows)
    // In the very middle of something round, a whole row is one spot.
    const isOne = along(col, row).every((n) => Math.abs(n) < 1e-6)
    const facing = unit(
      cross(
        along(col, isOne ? row - 1 : row),
        between(spot(col, row - 1), spot(col, row + 1)),
      ),
    )
    const [colour, open] = look(col / columns, row, facing[1])
    return [spot(col, row), facing, colour, 0.5, open]
  })
}
