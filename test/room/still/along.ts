import { mean, mix, relit, type Dot } from './dots'
import type { Look, Piece } from './scene'

/** How long a corner of the frame is, inside the board. In between are the rails. */
export const CORNER = 46

/**
 * Where the light is measured along the board: so far to the right for each `k`. The lamp and
 * the windows have their place in the room, wherever the board ends. So their light goes by
 * this and not by how long the board is. The bars of a window need them this close together.
 */
export const PLACES = Array.from({ length: 73 }, (_, i) => i * 25)
/** How long a board is that has all of them. The lamp would go along with a longer one, see
 * `lampIn`. */
export const LONG = 1920
/** How wide a piece is that stands for a place. */
const WIDE = 30

type Row = { from: Piece['from']; high: number } & Omit<
  Piece,
  'from' | 'size' | 'dots'
>
/** The mean colour of a piece that is so high, without any grain or relief. */
export const colourOf = (look: Look, { high, ...piece }: Row) =>
  mean(look({ size: [WIDE, high], dots: 1, isPlain: true, ...piece })).slice(
    0,
    3,
  )

/** The colour of a piece at each of those places, the first of which is `from` there. */
export const colours = (look: Look, k: number, { from, ...piece }: Row) =>
  PLACES.map((place) =>
    colourOf(look, { from: [from[0] + place * k, from[1]], ...piece }),
  )

/** What it is so far to the right of the first place, for each `k`. */
export function between(all: Dot[], at: number) {
  const next = PLACES.findIndex((place) => place > at)
  if (next < 0) return Array.from(all.at(-1)!)
  if (!next) return Array.from(all[0])
  const [from, to] = [PLACES[next - 1], PLACES[next]]
  return mix(all[next - 1], all[next], (at - from) / (to - from))
}

/** A row of the frame: so many pixels under the upper edge of the board, so high, and how it
 * is looked at. That says how far beside the middle of the screen a place of it is, too. */
type RowOfFrame = {
  y: number
  high: number
  up: number
  aside?: (x: number) => number
}
/** The colours that it has at each of those places. */
export const rowOf = (
  look: Look,
  k: number,
  { y, high, up, aside = () => 0 }: RowOfFrame,
  without: Piece['without'] = [],
) =>
  PLACES.map((place) => {
    const x = CORNER + place * k
    // Not on the brass of the corner.
    const from = Math.max(CORNER, x - WIDE / 2)
    return colourOf(look, {
      ...{ from: [from, y], high, tilt: [aside(x), up] },
      ...{ parts: ['brass', 'walnut'], without: ['pens', ...without] },
    })
  })

/** A dot where the row looks like `there`, so many pixels from the left edge of the board, as
 * it would be where it looks like `most`. */
export const evened = (dot: Dot, row: Dot[], k: number, x: number, most: Dot) =>
  relit(dot, between(row, (x - CORNER) / k), most)
