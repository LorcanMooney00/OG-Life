import type { Around } from '../around'
import { Mesh, STRIDE } from '../geometry'
import { POST } from './joinery'

/** Sizes of the case in the scene's own units, for what is made of plain boards. */
export type Sizes = Pick<Around, 'rows'> & {
  k: number
  /** How far the boards go to either side, and those that go into the last uprights. */
  end: number
  last: number
  /** The middle of the uprights between the bays. */
  bay: number
  back: number
  front: number
  /** Where the books stand, and the board over them, which goes up to there. */
  deck: number
  top: number
  cap: number
  /** On the lowest board, its lower edge, and the lid. */
  low: number
  foot: number
  lid: number
}

/** Which of the boards is the lid, and how far it stands out over the last upright. */
export const LID = 3
const LIP = 20
/** The boards at the back go on behind what is over and under them, or the wall
 * of the room shines through. */
const BEHIND = 8
/** How thick those are, and the ones that nobody may see stand out behind the wall. */
const PLANK = 12
const THIN = 5
/** What is left of the light in the corner between a board and the planks. */
const DIM = 0.1

/** The shelves, the uprights, and what is over and under them. */
export function boardsOf(sizes: Sizes) {
  const { k, end, last, bay, back, front, deck, rows } = sizes
  const { top, cap, low, foot, lid } = sizes
  const grain = 760 * k
  const frame = new Mesh()
    .box([-last, deck - 36 * k, back], [last, deck, front], 3 * k, grain, 0.13)
    .box([-end, top, back], [end, top + 40 * k, front], 3 * k, grain, 0.57)
    .box(
      [-end, top + 40 * k, back],
      [end, cap, front - 16 * k],
      3 * k,
      grain,
      0.31,
    )
    // The lid, behind the crown.
    .box(
      [-end - LIP * k, lid, back],
      [end + LIP * k, lid + 34 * k, front + (LIP - 16) * k],
      3 * k,
      grain,
      0.83,
    )
    .box([-end, foot, back], [end, low, front], 3 * k, grain, 0.71)
  rows
    .slice(1)
    .forEach(({ y }, i) =>
      frame.box(
        [-last, y - 36 * k, back],
        [last, y, front],
        3 * k,
        grain,
        0.44 - i * 0.25,
      ),
    )
  for (const at of last - bay > 1 ? [-last, -bay, bay, last] : [-bay, bay])
    frame.box(
      [at - (POST / 2) * k, low, back],
      [at + (POST / 2) * k, top, front - 6 * k],
      3 * k,
      grain,
      Math.sign(at) * 0.23,
    )
  return frame
}

/** Their edges at the wall are worn off as well, which one only sees from the side. It is as
 * dark there as in the corner beside it. */
export function dimAtWall({ data }: Mesh, { k, back }: Sizes) {
  for (let i = 0; i < data.length; i += STRIDE)
    if (data[i + 5] < -0.5 && data[i + 2] < back + 4 * k) data[i + 8] = DIM
}

/** The planks at the back, which go on for `half` to either side at the most. */
export function planksOf(
  { k, end, last, back, top, low }: Sizes,
  half: number,
  thick = PLANK,
) {
  const wall = new Mesh()
  const plank = 118 * k
  const count = Math.ceil(half / plank)
  for (let i = -count; i * plank < last; i++)
    if ((i + 1) * plank > -last)
      wall.box(
        [
          Math.max(i * plank + 0.8 * k, -end),
          low - BEHIND * k,
          back - thick * k,
        ],
        [Math.min((i + 1) * plank - 0.8 * k, end), top + BEHIND * k, back],
        2.4 * k,
        760 * k * 0.8,
        i * 0.538,
      )
  return wall
}

/** The same for whoever sees the bookcase from the side. The wall is painted before it, so
 * they would show behind its ends: here they end inside the last uprights. */
export function thinPlanksOf(sizes: Sizes, half: number) {
  const { k, last } = sizes
  const inner = last - (POST / 2) * k
  return planksOf(
    { ...sizes, last: inner, end: inner + BEHIND * k },
    half,
    THIN,
  )
}
