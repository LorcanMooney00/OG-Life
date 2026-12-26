import { Mesh, type Point } from '../../geometry'
import { BRICK } from '../../shaders'
import type { Part } from '../shapes'
import type { Place, Room } from '../thing'
import { baubles, type Bauble, type Colour } from './bauble'
import { chance, twig } from './fir'
import { lights } from './lights'

/** From one nail to the next, and how far it hangs down in between. */
const APART = 186
const DROP = 30
/** How thick a board is. */
const BOARD = 36

/** The line it hangs along, from one nail to the next. */
const hanging = (t: number, seed: number): Point => [
  (t - 0.5) * APART,
  -DROP * (1 - (2 * t - 1) ** 2) + 3 * Math.sin(t * 19 + seed),
  3 * Math.cos(t * 23 + seed),
]

/** Fir from one nail to the next, with small lights in it. */
export function swag(): Part[] {
  const fir = new Mesh()
  for (const seed of [0, 2.1, 4.2]) {
    const line = Array.from({ length: 25 }, (_, i) => hanging(i / 24, seed))
    twig(fir, line, { long: 13, count: 260, seed })
  }
  const spots = Array.from({ length: 8 }, (_, i): Point => {
    const [x, y, z] = hanging((i + 0.5) / 8, 1)
    return [x, y + (chance(i, 5) - 0.5) * 16, z + 12]
  })
  return [{ mesh: fir, kind: BRICK, art: 'tones' }, lights(spots, { size: 17 })]
}

/** Baubles at a nail, each on a thread of its own. */
export function cluster(): Part[] {
  const hung: [Colour, Bauble][] = [
    ['gold', { at: [-13, -22, 6], radius: 9 }],
    ['ruby', { at: [2, -40, 8], radius: 12 }],
    ['emerald', { at: [15, -20, 4], radius: 10 }],
  ]
  return baubles(
    Object.fromEntries(hung.map(([colour, one]) => [colour, [one]])),
  )
}

/** Every board that something can hang from: how high its lower edge is. */
const boards = ({ k, top, rows }: Room) => [
  top,
  ...rows.slice(0, -1).map(({ y }) => y - BOARD * k),
]

/** The nails: one in the middle of each column, and others evenly in between. */
function nails({ k, side }: Room) {
  const count = Math.max(1, Math.round(side / (APART * k)))
  return { apart: side / count, last: 2 * count }
}

const along = (room: Room, from: number, to: number, z: number): Place[] =>
  boards(room).flatMap((y) => {
    const { apart, last } = nails(room)
    return Array.from({ length: last * 2 + 1 }, (_, i) => i - last)
      .filter((i) => i >= from - last && i <= last + to)
      .map((i) => ({
        at: [(i + (to ? 0.5 : 0)) * apart, y + 6 * room.k, z * room.k] as Point,
        larger: apart / (APART * room.k),
      }))
  })
export const swags = (room: Room) => along(room, 0, -1, 46)
export const clusters = (room: Room) =>
  along(room, 0, 0, 46).filter(({ at: [x, y] }) => x || y < room.top)
