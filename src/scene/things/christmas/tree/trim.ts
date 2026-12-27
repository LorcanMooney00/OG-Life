import type { Mesh, Point } from '../../../geometry'
import type { Part } from '../../shapes'
import { baubles, type Bauble, type Colour } from '../bauble'
import { chance } from '../fir'
import { lights } from '../lights'
import { HIGH, reach } from './branches'

/** How far the lights are in front of their twigs, or needles would cross them. */
const BEFORE = 8
/** Where the star is. */
export const STAR: Point = [0, 279, 7]

/** Among the tips of the branches at this height, `turn` from the front. */
const among = (turn: number, y: number, out = 1): Point => {
  const wide = reach(y) * out
  return [Math.sin(turn) * wide, y, Math.cos(turn) * wide + 3]
}

/** Which way each hangs, how high and how large it is. */
const hung: Record<Colour, [turn: number, y: number, radius: number][]> = {
  gold: [
    [0.12, 193, 6],
    [0.95, 148, 6.5],
    [-0.75, 104, 7.5],
    [0.25, 92, 7],
  ],
  ruby: [
    [0.6, 214, 5.5],
    [-0.85, 168, 6.5],
    [0.2, 140, 7.5],
    [1, 90, 7.5],
  ],
  emerald: [
    [-0.35, 122, 7],
    [0.7, 116, 6.5],
  ],
}

const placed = Object.entries(hung).map(
  ([colour, all]) =>
    [
      colour,
      all.map(([turn, y, radius]): Bauble => ({
        at: among(turn, y - radius),
        radius,
      })),
    ] as const,
)
const balls = placed.flatMap(([, some]) => some)

export const hangings = () =>
  baubles(Object.fromEntries(placed), { round: 13, high: 7 })

/** A string of beads, round and round from the top, hanging a little each time. */
export function beads(mesh: Mesh) {
  const all = 4.6 * Math.PI * 2
  for (let turn = 0.6; turn < all;) {
    const y = HIGH - 14 - 166 * (turn / all) ** 0.85
    turn += 6.6 / reach(y)
    // It goes in among the needles where it goes round to the back.
    const front = Math.cos(turn)
    if (front < 0.25) continue
    const dip = 5 * Math.abs(Math.sin(turn * 2.5))
    bead(mesh, among(turn, y - dip, 0.84 + 0.11 * front), 1.8)
  }
}

/** One bead. Only its front, since a shelf is never seen from behind. */
function bead(mesh: Mesh, [x, y, z]: Point, radius: number) {
  const rim = (i: number) => {
    const turn = (i / 6) * Math.PI * 2
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const at: Point = [x + c * radius, y + s * radius, z]
    mesh.vertex(at, [c * 0.92, s * 0.92, 0.39], 0.5, 0.5)
  }
  for (let i = 0; i < 6; i++) {
    mesh.vertex([x, y, z + radius], [0, 0, 1], 0.5, 0.5)
    rim(i)
    rim(i + 1)
  }
}

/** Small lights all over it, the more the wider it is there. */
export function glimmer(): Part {
  const count = 28
  const all = Array.from({ length: count }, (_, i): Point => {
    const y = HIGH - 14 - 172 * Math.sqrt((i + 0.5) / count)
    const turn = (((i * 0.618) % 1) - 0.5) * 1.95
    const [x, high, z] = among(turn, y + 8 * (chance(i, 9) - 0.5), 0.95)
    return [x, high, z + BEFORE]
  })
  // One right in front of a bauble would look like a flaw in its glass.
  const free = all.filter(([x, y]) =>
    balls.every(
      ({ at, radius }) => Math.hypot(at[0] - x, at[1] - y) > radius + 4,
    ),
  )
  return lights(free, { size: 18, before: BEFORE })
}

/** The star shines, too. */
export function starlight(): Part {
  const [x, y, z] = STAR
  return lights([[x, y, z + 12]], { size: 46, heart: 0, before: 12 })
}
