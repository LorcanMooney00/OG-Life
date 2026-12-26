import { mean, mix, type Dot } from './dots'
import type { Look, Piece } from './scene'

/** How long a corner of the frame is, inside the board. In between are the rails. */
export const CORNER = 46

/**
 * Where the light is measured along the board: so far to the right for each `k`. The lamp
 * is beside the bookcase, on the left of the board, and stays there when that grows. So its
 * light goes by this and not by how long the board is, and at the end it falls no further.
 */
export const PLACES = [
  ...[0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000],
  ...[2500, 3000, 4000, 5500],
]
/** How long a board is that has all of them, on the largest screen there is here. */
export const LONG = 7000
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

/** How light a row of the frame is at each of them, next to where it is lightest. */
export function lightAlong(
  look: Look,
  k: number,
  row: { y: number; high: number; tilt: Piece['tilt'] },
) {
  const { y, ...rest } = row
  const light = colours(look, k, {
    ...{ from: [CORNER, y], ...rest },
    ...{ parts: ['brass', 'walnut'], without: 'pens' },
  }).map(([r, g, b]) => r + g + b)
  const most = Math.max(...light)
  return light.map((n) => n / most)
}

/** How light such a row is so many pixels from the left edge of the board. */
export const lightAt = (light: number[], k: number, x: number) =>
  between(
    light.map((n) => [n]),
    (x - CORNER) / k,
  )[0]
