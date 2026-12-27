import { Mesh, type Point } from '../../geometry'
import { BRICK } from '../../kinds'
import type { Part } from '../shapes'
import type { Place, Room } from '../thing'
import { baubles, type Bauble, type Colour } from './bauble'
import { chance, twig } from './fir'
import { lights } from './lights'

/** From one nail to the next, and how far it hangs down in between. */
const APART = 186
const DROP = 28
/** The same for a short one at the end, where there is no room for a whole one. */
const SHORT = 92
const DROP_SHORT = 13
/** How thick a board is, and how wide an upright. */
const BOARD = 36
const POST = 38
/** How far forward it hangs, before the case and on the last uprights, which stand out
 * from that, and how far the card does. */
const BEFORE = 46
const ON_LAST = 60
const CARD = 40
/** How far out needles reach. The lights are in front, or some would cross them. */
export const NEEDLES = 22
const STRANDS = 4
const LIGHTS = 9

type Size = [wide: number, drop: number]
const whole: Size = [APART, DROP]

/** One strand of it, from one nail to the next. They wind round each other. */
function strand(n: number, seed: number, [wide, drop]: Size) {
  const steps = 20
  return Array.from({ length: steps + 1 }, (_, i): Point => {
    const t = i / steps
    // Thinner at the nails, where the next one goes on.
    const loose = 5 * (0.5 + Math.sin(Math.PI * t) / 2)
    const turn = (t * 15 * wide) / APART + seed + (n / STRANDS) * Math.PI * 2
    return [
      (t - 0.5) * wide,
      -drop * (1 - (2 * t - 1) ** 2) + loose * Math.sin(turn),
      loose * Math.cos(turn),
    ]
  })
}

/** Fir from one nail to the next, with small lights in it. */
export function swag(seed: number, size = whole): Part[] {
  const [wide, drop] = size
  const fir = new Mesh()
  const count = Math.round((240 * wide) / APART)
  for (let n = 0; n < STRANDS; n++)
    twig(fir, strand(n, seed, size), { long: 15, count, seed: seed + n })
  const length = Math.round((LIGHTS * wide) / APART)
  const spots = Array.from({ length }, (_, i): Point => {
    const t = (i + 0.3 + 0.4 * chance(i, seed)) / length
    return [
      (t - 0.5) * wide,
      -drop * (1 - (2 * t - 1) ** 2) + (chance(i, seed + 5) - 0.5) * 17,
      NEEDLES,
    ]
  })
  return [
    { mesh: fir, kind: BRICK, art: 'tones' },
    lights(spots, { size: 19, heart: 0.1, before: NEEDLES }),
  ]
}
export const shortSwag = () => swag(1.1, [SHORT, DROP_SHORT])

type Hung = [Colour, x: number, down: number, radius: number]
/** Baubles that hang from one nail, each on a thread of its own. */
const bunches: Hung[][] = [
  [
    ['gold', -13, 30, 9],
    ['ruby', 3, 47, 12.5],
    ['emerald', 16, 27, 10],
  ],
  [
    ['emerald', -11, 42, 11.5],
    ['gold', 8, 29, 9.5],
  ],
  [
    ['ruby', -14, 27, 9.5],
    ['gold', 1, 48, 12],
    ['ruby', 15, 32, 8],
  ],
]
export function bunch(which: number): Part[] {
  const all: Partial<Record<Colour, Bauble[]>> = {}
  bunches[which].forEach(([colour, x, down, radius], i) => {
    const one = { at: [x, -down, 7 + 3 * (i % 2)] as Point, radius }
    ;(all[colour] ??= []).push({ ...one, hangs: [x * 0.35, 0, 6] })
  })
  return [baubles(all, { round: 18, high: 10 })]
}

/** How far it goes to either side: up to the middle of the last upright. */
const end = ({ k, end }: Room) => end - (POST / 2) * k
/** What is left at an end, as a part of a whole swag, gets none of its own if it is
 * less than this, and a short one if it is less than that. */
const NONE = 0.3
const WHOLE = 0.7

/**
 * The nails along each board that something can hang from, `at` so many swags from the
 * middle of the books. Either there is one right there, or that is between two of them.
 * The last one is at the end on either side, wherever that is.
 */
function nails(room: Room) {
  const { k, top, side, rows } = room
  const count = Math.max(1, Math.round(side / (APART * k)))
  const apart = side / count
  const last = end(room) / apart
  const line = (y: number, by: number) => {
    const most = Math.floor(last - NONE - by) + by
    const all = Array.from({ length: 2 * most + 1 }, (_, n) => n - most)
    // Counted from further to the left, so that none of them is below nothing.
    const i = 8 * count - most - by
    return [-last, ...all, last].map((at, n) => ({
      ...{ i: i - 1 + n, y, at, apart },
      isEnd: Math.abs(at) === last,
    }))
  }
  const under = (row: number) => rows[row].y + (6 - BOARD) * k
  return [line(top - 9 * k, 0.5), line(under(0), 0), line(under(1), 0.5)]
}

/** It goes along in front of the case. Only at the top the middle of it hangs further
 * back, behind the card with the index. */
const forward = (row: number, at: number, larger: number) =>
  !row && Math.abs(at) < 1.1 ? CARD - NEEDLES * larger : BEFORE

/** From each nail to the next. */
const spans =
  (fits: (wide: number, i: number) => boolean, size = APART) =>
  (room: Room): Place[] =>
    nails(room).flatMap((line, row) =>
      line.slice(1).flatMap(({ at, y, apart }, n) => {
        const { at: from, i } = line[n]
        const middle = (from + at) / 2
        const larger = ((at - from) * apart) / (size * room.k)
        const z = forward(row, middle, larger) * room.k
        return fits(at - from, i + row)
          ? [{ at: [middle * apart, y, z] as Point, larger }]
          : []
      }),
    )
export const swags = (which: number) =>
  spans((wide, i) => wide >= WHOLE && i % 2 === which)
export const shortSwags = spans((wide) => wide < WHOLE, SHORT)

const hung = (room: Room, some: (i: number, isEnd: boolean) => boolean) =>
  nails(room).flatMap((line, row) =>
    line
      .filter(({ i, isEnd }) => some(i + row, isEnd))
      .map(({ at, y, apart, isEnd }) => {
        const larger = apart / (APART * room.k)
        const z = isEnd ? ON_LAST : forward(row, at, larger)
        return { at: [at * apart, y, z * room.k] as Point, larger }
      }),
  )
const { length } = bunches
export const hooks = (which: number) => (room: Room) =>
  hung(room, (i) => i % length === which)

/** How long each end is, from the top left one: not two of them alike, as by hand. */
const LONG = [1.04, 0.94, 0.9, 1.08, 1.1, 0.98]
/** Where the ends of it hang down. */
export const ends = (room: Room) =>
  hung(room, (_, isEnd) => isEnd).map(({ at, larger }, i): Place => ({
    ...{ at, larger: larger * LONG[i], mirrored: at[0] < 0 },
  }))
