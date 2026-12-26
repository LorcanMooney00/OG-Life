import { Mesh, type Point } from '../../geometry'
import { BRICK } from '../../shaders'
import type { Part } from '../shapes'
import type { Place, Room } from '../thing'
import { baubles, type Bauble, type Colour } from './bauble'
import { chance, twig } from './fir'
import { lights } from './lights'

/** From one nail to the next, and how far it hangs down in between. */
const APART = 186
const DROP = 28
/** How thick a board is. */
const BOARD = 36
/** How far forward it hangs, before the case, and how far the card does. */
const BEFORE = 46
const CARD = 40
/** How far out needles reach. The lights are in front, or some would cross them. */
const NEEDLES = 22
const STRANDS = 4
const LIGHTS = 9

/** One strand of it, from one nail to the next. They wind round each other. */
function strand(n: number, seed: number) {
  const steps = 20
  return Array.from({ length: steps + 1 }, (_, i): Point => {
    const t = i / steps
    // Thinner at the nails, where the next one goes on.
    const loose = 5 * (0.5 + Math.sin(Math.PI * t) / 2)
    const turn = t * 15 + seed + (n / STRANDS) * Math.PI * 2
    return [
      (t - 0.5) * APART,
      -DROP * (1 - (2 * t - 1) ** 2) + loose * Math.sin(turn),
      loose * Math.cos(turn),
    ]
  })
}

/** Fir from one nail to the next, with small lights in it. */
export function swag(seed: number): Part[] {
  const fir = new Mesh()
  for (let n = 0; n < STRANDS; n++)
    twig(fir, strand(n, seed), { long: 15, count: 240, seed: seed + n })
  const spots = Array.from({ length: LIGHTS }, (_, i): Point => {
    const t = (i + 0.3 + 0.4 * chance(i, seed)) / LIGHTS
    return [
      (t - 0.5) * APART,
      -DROP * (1 - (2 * t - 1) ** 2) + (chance(i, seed + 5) - 0.5) * 17,
      NEEDLES,
    ]
  })
  return [
    { mesh: fir, kind: BRICK, art: 'tones' },
    lights(spots, { size: 19, heart: 0.1 }),
  ]
}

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

/** How far it goes on to the right, and as far to the left. */
const end = ({ side }: Room) => 2 * side

/**
 * The nails along each board that something can hang from. Either there is one in
 * the middle of every column, or that is right between two of them. It goes along
 * in front of the case. Only at the top the part in the middle hangs further back,
 * behind the card with the index.
 */
function nails(room: Room) {
  const { k, top, side, rows } = room
  const count = Math.max(1, Math.round(side / (APART * k)))
  const apart = side / count
  const last = Math.floor(end(room) / apart)
  const line = (y: number, between: boolean) =>
    Array.from({ length: 2 * last + 1 }, (_, i) => ({
      ...{ i, y, apart },
      x: (i - last + (between ? 0.5 : 0)) * apart,
    }))
  const under = (row: number) => rows[row].y + (6 - BOARD) * k
  return [line(top - 9 * k, true), line(under(0), false), line(under(1), true)]
}

const every =
  (of: number, which: number, between: number) =>
  (room: Room): Place[] =>
    nails(room).flatMap((line, row) =>
      line
        .filter(({ i }) => (i + row) % of === which)
        .map(({ x, y, apart }) => {
          const middle = x + between * apart
          const larger = apart / (APART * room.k)
          const behind = !row && Math.abs(middle) < apart * 1.1
          const z = behind ? CARD - NEEDLES * larger : BEFORE
          return { at: [middle, y, z * room.k], larger }
        }),
    )
export const swags = (which: number) => every(2, which, 0.5)
export const hooks = (which: number) => every(bunches.length, which, 0)
