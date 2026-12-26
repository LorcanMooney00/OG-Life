import { Mesh, rectangle, STRIDE } from '../geometry'
import type { Spot } from './outline'
import type { Plan } from './plan'
import { mould } from './profile'

// The panelling as a joiner would build it. All sizes are for a `k` of 1, as in
// `Plan`: across a moulding, and how far it stands out from the wall.

/** The boards that everything is set in: how far they stand out from the wall. */
const FACE = 8
/** The upright ones, and those over and under the fields up to where rail and skirting
 * begin. Half an upright belongs to the field on each side of it. */
export const STILE = 84
/** The fields: how far over the floor they begin, and how far below the rail they end. */
const LOW = 188
const HIGH = 102
/** How wide a field is with its upright, or nearly so. */
const PITCH = 520
/** How far its edges are worn off, by many coats of paint. */
export const SOFT = 0.9

/** The rail, from the boards below it up to the wall over it. `across` is up, from the
 * top of it: a small fillet, a hollow, a round nose, and a flat strip to end it. */
export const RAIL: Spot[] = [
  [STILE / 2 - HIGH, FACE],
  [-39, FACE],
  [-39, 11],
  [-36, 11, -0.3],
  [-24, 16.5],
  [-22.6, 16.5],
  [-22.6, 18, 0.34],
  [-16, 24, 0.36],
  [-8.6, 15.5],
  [-7, 15.5],
  [-7, 10.5],
  [-1.6, 10.5],
  [0, 8.6],
  [0, 0],
]
/** Where its nose is, which keeps the lamp off what is below. */
export const NOSE = [-16, 24]

/** The skirting, from the floor up to the boards over it: a high plain board with a
 * round on it and a hollow, like the rail upside down. */
export const SKIRTING: Spot[] = [
  [0, 20],
  [99, 20],
  [101.5, 18],
  [101.5, 16.6, 0.3],
  [110, 13.4, -0.26],
  [119, 9.8],
  [122, 9.8],
  [122, FACE],
  [LOW - STILE / 2, FACE],
]

/** What is around a field, from the middle of the upright inwards: a bead over the edge
 * of the boards, a hollow, and the slope up to the middle of the field. */
export const FRAME: Spot[] = [
  [-STILE / 2, FACE],
  [-9, FACE],
  [-9, 10.6, 0.34],
  [-3.4, 14, 0.3],
  [1.6, 10.2],
  [1.6, 8.6, -0.3],
  [10, 3.6],
  [14, 3.6],
  [14, 1.6],
  [21, 1.6],
  [61, 6],
  [61, 7.2],
  [66, 7.2],
]
/** The top of the bead. */
export const BEAD = [-3.4, 14]

/** How the fields are divided: where one of the uprights is, how far it is from one to
 * the next, and where the openings between them end. */
export type Fields = {
  first: number
  pitch: number
  low: number
  high: number
}

/**
 * One upright stands in the middle between the bookcase and the board, and one as far on
 * the other side of the bookcase, so that this hangs over a whole number of fields.
 */
export function divided({
  k,
  bookcase,
  board,
  floor,
  rail,
}: Pick<Plan, 'k' | 'bookcase' | 'board' | 'floor' | 'rail'>): Fields {
  const middle = (bookcase.left + bookcase.right) / 2
  const first = (bookcase.right + board.left) / 2
  const count = Math.max(1, Math.round((2 * (first - middle)) / (PITCH * k)))
  return {
    ...{ first, pitch: (2 * (first - middle)) / count },
    ...{ low: floor + LOW * k, high: rail - HIGH * k },
  }
}

const scaled = (spots: Spot[], k: number) =>
  spots.map(([a, b, bend]): Spot => [a * k, b * k, bend])

/** The same again, moved across. */
function again(all: Mesh, { data, corners }: Mesh, across: number) {
  const first = all.data.length / STRIDE
  for (let i = 0; i < data.length; i++)
    all.data.push(i % STRIDE ? data[i] : data[i] + across)
  for (const corner of corners) all.corners.push(first + corner)
}

/** All of it, with the fields from one number to another, where 0 is the one that begins
 * between the bookcase and the board. */
export function wainscot(
  { k, wall, floor, rail }: Plan,
  { first, pitch, low, high }: Fields,
  [from, to]: number[],
) {
  const all = new Mesh()
  const along = (spots: Spot[], y: number) =>
    mould(
      all,
      scaled(spots, k),
      [
        [first + from * pitch, y],
        [first + to * pitch, y],
      ],
      { z: wall, soft: SOFT * k },
    )
  along(RAIL, rail)
  along(SKIRTING, floor)
  const field = new Mesh()
  const half = (STILE / 2) * k
  const [left, right] = [first + half, first + pitch - half]
  mould(field, scaled(FRAME, k), rectangle(left, low, right, high, 0), {
    ...{ z: wall, closed: true, soft: SOFT * k },
  })
  const [inside, out] = FRAME.at(-1)!
  const inset = inside * k
  field.sheet(
    ...([left + inset, low + inset, right - inset, high - inset] as const),
    wall + out * k,
    1,
  )
  for (let i = from; i < to; i++) again(all, field, i * pitch)
  return all
}
