import { FURTHER } from './around'
import type { Room } from './bookcase'
import { clamp, mix, smooth } from './easing'
import type { Free, Way } from './gaze'
import type { Point } from './geometry'
import type { Plan } from './room/plan'
import { lensFor, type View } from './walk'

/** What it takes to know how the bookcase is seen. */
export type Shelves = Pick<Room, 'across' | 'back'> & {
  rows: Pick<Room['rows'][number], 'look' | 'y'>[]
}

/** How far in front of its place the shelf sets out from. */
export const CLOSER = 260

/** How far the reader looks down, and how high the shelf there is. */
export function lookingDown(rows: Shelves['rows'], at: number) {
  const down = clamp(at / (rows.length - 1)) * (rows.length - 1)
  const i = Math.min(rows.length - 2, Math.floor(down))
  // Past either end there is no more shelf, but it still gives a little.
  const on = at - i
  return {
    look: mix(rows[i].look, rows[i + 1].look, on),
    shelf: mix(rows[i].y, rows[i + 1].y, on),
    below: Math.min(1, down),
  }
}

/** The other way round: how many shelves down that is. */
function downTo(rows: Shelves['rows'], look: number) {
  const next = rows.findIndex((row, i) => i > 0 && look <= row.look)
  if (next < 0) return rows.length - 1
  const [from, to] = [rows[next - 1].look, rows[next].look]
  // On a high screen the first two are in sight from the same place.
  return next - 1 + (to > from ? clamp((look - from) / (to - from)) : 0)
}

/** How the bookcase is moved for whoever looks there: across, up, and back. */
export function viewFrom(
  { across, back, rows }: Shelves,
  [aside, down]: Way,
): Point {
  const { look, below } = lookingDown(rows, down)
  const away = smooth(1 - (1 - Math.min(1, Math.abs(aside))) * (1 - below))
  return [-across * aside, look, -back * away]
}

/** Less than that is not in sight. */
const DOT = 1

/** What is in the middle of the view then, on the front of the shelves, and from how far
 * away it is seen: at 1 from as close as the books are. */
export function seenFrom(
  shelves: Shelves,
  { at, off, size, overall }: Free,
  eye: number,
): View {
  const [x, y, z] = viewFrom(shelves, at)
  return { x: off[0] - x, y: off[1] - y, far: (eye - z) / eye / size, overall }
}

/** What that is off by from one of the usual ways to look. */
export function offFrom(
  shelves: Shelves,
  { x, y, far, overall }: View,
  at: Way,
  eye: number,
): Free {
  const near = seenFrom(shelves, { at, off: [0, 0], size: 1 }, eye)
  const off = [x - near.x, y - near.y] as const
  return { at, off, size: near.far / far, overall }
}
/** The same from the nearest of them. */
export function nearestTo(shelves: Shelves, view: View, eye: number) {
  const aside = Math.max(-1, Math.min(1, view.x / shelves.across))
  return offFrom(shelves, view, [aside, downTo(shelves.rows, -view.y)], eye)
}

/** On each of the shelves something stands in the middle and on either side. */
type Bays = Pick<Room, 'side' | 'tall'> & {
  rows: Pick<Room['rows'][number], 'y'>[]
}
/** The middle of one of those places. */
export const middleOf = (
  { rows, side, tall }: Bays,
  [across, down]: Way,
): Pick<View, 'x' | 'y'> => ({ x: across * side, y: rows[down].y + tall / 2 })

/** From the usual places one looks at what is a little lower than the middle of the screen,
 * by such a part of its height, and from further away by no more than that. */
const LOWER = 0.17
/** Which of those places somebody looks at, more than any other. */
export function lookedAt(
  { rows, side, tall }: Bays,
  { x, y, far }: View,
  { height }: { height: number },
): Way {
  const low = y - LOWER * height * Math.min(far, 1 / FURTHER)
  const offs = rows.map((row) => Math.abs(row.y + tall / 2 - low))
  const across = Math.max(-1, Math.min(1, Math.round(x / side)))
  return [across + 0, offs.indexOf(Math.min(...offs))]
}

/** The edges of something, from the middle of the books: across, and up. */
export type Sides = Record<'left' | 'right' | 'top' | 'foot', number>

/** How much of the shelves there is to see from the usual places, all of them together. */
export function usualOf(
  { across, back, rows }: Shelves,
  { width, height, eye }: Record<'width' | 'height' | 'eye', number>,
): Sides {
  const far = (eye + back) / eye
  const [wide, high] = [(width / 2) * far, (height / 2) * far]
  return {
    left: -across - wide,
    right: across + wide,
    top: high,
    foot: -rows[rows.length - 1].look - high,
  }
}

/** Whether somebody sees anything beyond those. */
export function seesPast(
  { left, right, top, foot }: Sides,
  { x, y, far }: View,
  { width, height }: Record<'width' | 'height', number>,
) {
  const [wide, high] = [(width / 2) * far - DOT, (height / 2) * far - DOT]
  return (
    x - wide < left || x + wide > right || y + high > top || y - high < foot
  )
}

/** How far from the middle of the screen the near end of the board is then, as a part of all
 * its width. */
const BESIDE = 0.43

/** How small the bookcase has to be for the near end of the board to be in sight as well,
 * beside it, for somebody who has the middle of the bookcase in front of them. */
export function besideBoard(
  { board, corner, size, wall }: Plan,
  { width, eye }: Record<'width' | 'eye', number>,
) {
  const across = corner / size
  /** How far it is before the front of the shelves. */
  const ahead = (wall + board.left - corner) / size
  return 1 / (across / (BESIDE * width) + ahead / (eye * lensFor(0)))
}
