import type { Mesh } from '../geometry'
import { placesOf, type Pair, type Place, type Spot } from '../room/outline'
import type { Block } from '../room/plan'
import { edgeOf } from './frame'
import { screw } from './screw'
import { fewer, thicker } from './shapes'
import { wrap } from './wrap'

/** How much thicker than the wood a sleeve is, how long its arms are, and how round the
 * corner of the board is. */
const THICK = 0.9
const LONG = 50
const ROUND = 5.5
/** Its sleeve stands off by so much, from the middle of the corner on: around that, all
 * along the arm, and up over the collar at the end of it, down to the wood. */
const SWELL: Spot[] = [
  ...[0, 1.1, 2.2, 3.3, 4.4, ROUND].map((along): Spot => [along, 0]),
  [LONG - 4.6, 0],
  [LONG - 4.6, 0],
  [LONG - 3.7, 1.5],
  [LONG - 1.5, 2],
  [LONG, 1.5],
  [LONG, -THICK],
]
/** How far from the corner its screws are, along and across. */
const SCREW: Pair = [37, 6.9]
/** After how much of it the marks in brass begin anew. */
export const BRASS = 60

/** The corners of the board in their sleeves of brass, which are screwed on. `wood` is
 * what they go around. */
export function sleeves(mesh: Mesh, board: Block, wood: Place[]) {
  const { left, right, top, foot } = edgeOf(board)
  const cut = fewer(thicker(wood, THICK))
  const swell = [
    ...placesOf(SWELL.slice(0, 7), 99),
    ...fewer(placesOf(SWELL.slice(7), 99)),
  ]
  const print = (along: number, far: number): Pair => [
    along / BRASS,
    far / BRASS,
  ]
  for (const [i, [x, y]] of [
    [left, top],
    [right, top],
    [left, foot],
    [right, foot],
  ].entries()) {
    for (const isUp of [false, true]) {
      /** From along the arm and across it to the wall. */
      const turned = (along: number, across: number): Pair => {
        const [a, b] = isUp ? [across, along] : [along, across]
        return [i % 2 ? -a : a, i < 2 ? -b : b]
      }
      const spotAt = (along: number, across: number) => {
        // Half of the way around the corner belongs to each arm. Inside of its middle
        // the two meet in an edge.
        const angle = Math.max(0, 1 - along / ROUND) * (Math.PI / 4)
        const [s, c] = [Math.sin(angle), Math.cos(angle)]
        const left = Math.max(0, ROUND - across)
        const isRound = along < ROUND
        const [a, b] = turned(
          Math.max(across, isRound ? ROUND - left * s : along),
          isRound ? Math.max(across, ROUND - left * c) : across,
        )
        return {
          at: [x + a, y + b] as Pair,
          along: turned(c, -s),
          across: turned(s, c),
        }
      }
      wrap(mesh, cut, swell, spotAt, print)
      const [a, b] = turned(...SCREW)
      screw(
        mesh,
        [x + a, y + b, 0],
        0.6 + 1.9 * i + (isUp ? 1.1 : 0),
        turned(0, 1),
        (over) => faceAt(cut, SCREW[1] + over),
        BRASS,
      )
    }
  }
  return mesh
}

/** How high something is that far across, and which way it faces there. */
function faceAt(cut: Place[], across: number) {
  const next = cut.findIndex(({ at }) => at[0] >= across)
  const [p, q] = [cut[Math.max(next, 1) - 1], cut[Math.max(next, 1)]]
  const t = (across - p.at[0]) / (q.at[0] - p.at[0] || 1)
  const [a, b] = [0, 1].map((i) => p.way[i] + (q.way[i] - p.way[i]) * t)
  return { out: p.at[1] + (q.at[1] - p.at[1]) * t, way: [a, b] as Pair }
}
