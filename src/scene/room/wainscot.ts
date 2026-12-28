import { Mesh, rectangle, STRIDE } from '../geometry'
import type { Pair, Spot } from './outline'
import type { Side } from './fold'
import type { Plan } from './plan'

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
/** How wide a field is with its upright. */
export const PITCH = 520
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

/** The cornice under the ceiling, from its foot on the wall up to there: a fillet, a hollow, and
 * a round nose. `across` is how far under the ceiling. */
export const CORNICE: Spot[] = [
  [-88, 0],
  [-88, 7],
  [-81, 7, 0.3],
  [-76, 10],
  [-76, 12.5, -0.36],
  [-24, 55],
  [-20, 55],
  [-20, 59, 0.4],
  [-6, 70],
  [-6, 72],
  [0, 72],
]

/** An outline as one sees it from in front: of two spots right behind each other there is
 * only the first one, as the wood between them has no height from there. But the boards are
 * flat right up to what is on them, or their joints would look bent from the side. */
const front = (spots: Spot[]) =>
  spots.filter(
    ([across, out], i) =>
      out === FACE ||
      ![spots[i - 1], spots[i + 1]].some(
        (next) => next?.[0] === across && next[1] > out,
      ),
  )

/** Where a strip of wood begins and ends, for a spot so far across. */
type Ends = (across: number) => Pair[]

/** How the fields are divided: where one of the uprights is, how far it is from one to
 * the next, and where the openings between them end. */
export type Fields = {
  first: number
  pitch: number
  low: number
  high: number
}

/** Each wall has a whole upright in the corner. The fields go by the room, and not by how wide
 * the bookcase is: under a small one they got far too long. */
export function divided(
  { k, corner, floor, rail }: Pick<Plan, 'k' | 'corner' | 'floor' | 'rail'>,
  side: Side,
): Fields {
  const half = ((side === 'books' ? -1 : 1) * STILE) / 2
  return {
    ...{ first: corner + half * k, pitch: PITCH * k },
    ...{ low: floor + LOW * k, high: rail - HIGH * k },
  }
}

/** What goes all along the walls goes by. */
type Lines = Pick<Plan, 'k' | 'wall' | 'corner' | 'floor' | 'rail' | 'ceiling'>

/** The same again, moved across. */
function again(all: Mesh, one: Mesh, across: number) {
  const start = all.data.length
  all.join(one)
  const { data } = all
  for (let i = start; i < data.length; i += STRIDE) data[i] += across
}

/**
 * All of it, with the fields from one number to another, where 0 is the first one on the wall
 * with the board. It is only made of flat strips, from each spot of
 * an outline to the next. What is round or worn on them is left to `sections`: as shapes
 * that is thinner than a dot from most places, and took twice as long to draw. What goes along
 * the wall ends at the corner, right where that of the other wall is before it.
 */
export function wainscot(
  { k, wall, corner, floor, rail, ceiling }: Lines,
  { first, pitch, low, high }: Fields,
  [from, to]: number[],
) {
  /** Strips between two ends, which are somewhere else for each spot. */
  const strips = (mesh: Mesh, spots: Spot[], ends: Ends) =>
    mesh.grid(1, spots.length - 1, (side, part) => {
      const [across, out] = spots[Math.round(part * (spots.length - 1))]
      return [[...ends(across * k)[side], wall + out * k], [0, 0, 1], 0, 0]
    })
  const all = new Mesh()
  const ends = [from, to].map((i) => (i ? first + i * pitch : corner))
  const along = (y: number) => (across: number) =>
    ends.map((x): Pair => [x, y + across])
  // One looks down on the top of the rail, which goes back to the wall.
  strips(all, [...front(RAIL), RAIL.at(-1)!], along(rail))
  strips(all, front(SKIRTING), along(floor))
  strips(all, front(CORNICE), along(ceiling))

  const field = new Mesh()
  const half = (STILE / 2) * k
  /** The corners of a field, so far inwards from the edge of its opening. */
  const inwards = (across: number) =>
    rectangle(
      ...([first + half + across, low + across] as const),
      ...([first + pitch - half - across, high - across] as const),
      0,
    )
  for (let i = 0; i < 4; i++)
    strips(field, front(FRAME), (across) => {
      const corners = inwards(across)
      return [corners[i], corners[(i + 1) % 4]]
    })
  // The other half of the upright in the corner.
  if (!from || !to)
    all.sheet(
      ...([first, low - half, corner, high + half] as const),
      ...([wall + FACE * k, 1] as const),
    )
  const [inside, out] = FRAME.at(-1)!
  const [[a, b], , [c, d]] = inwards(inside * k)
  field.sheet(a, b, c, d, wall + out * k, 1)
  for (let i = from; i < to; i++) again(all, field, i * pitch)
  return all
}
