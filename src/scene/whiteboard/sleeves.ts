import type { Mesh } from '../geometry'
import { placesOf, type Pair, type Place, type Spot } from '../room/outline'
import type { Block } from '../room/plan'
import { edgeOf } from './frame'
import { screw } from './screw'
import { fewer, filled, STRIP, thicker } from './shapes'
import { wrap } from './wrap'

/** How much thicker than the wood a sleeve is, how long its arms are, and how round the
 * corner of the board is. */
const THICK = 0.9
const LONG = 50
const ROUND = 5.5
/** The steps along an arm: around the corner, and straight on from there. */
const ARM = [0, 1.1, 2.2, 3.3, 4.4, ROUND, 11, 17, 23, 29, 35, 40, LONG - 4]
/** It is cast and polished by hand, and leans towards the corner by so much in the middle.
 * So its long lights begin and end softly, though its edges are straight. */
const LEAN = 0.16
/** The collar at the end of it, which rises out of the sleeve in a soft curve and ends
 * straight on the wood: how far along, and how much further out than the sleeve. */
const COLLAR: Spot[] = [
  [LONG - 5.6, -2],
  [LONG - 4.6, 0],
  [LONG - 3.6, 1.3],
  [LONG - 2.2, 1.95],
  [LONG - 0.9, 2],
  [LONG, 1.6],
  [LONG, 1.6],
  [LONG, -THICK],
]
/** Both end beside the thin line of brass. */
const INNER = STRIP[0][0]
/** How far from the corner its screws are, along and across. */
const SCREW: Pair = [37, 6.9]
/** All of their slots point the same way, as whoever was proud of it would leave them. */
const TURNED = -0.6
/** After how much of it the marks in brass begin anew. */
export const BRASS = 60

/** The corners of the board in their sleeves of brass, which are screwed on. `wood` is
 * what they go around. */
export function sleeves(mesh: Mesh, board: Block, wood: Place[]) {
  const { left, right, top, foot } = edgeOf(board)
  const cut = fewer(thicker(wood, THICK))
  const arm = ARM.map((along): Place => {
    const lean =
      LEAN *
      Math.sin((Math.PI * Math.max(0, along - ROUND)) / (LONG - 4 - ROUND))
    return { at: [along, 0], way: [-lean, 1], far: along, open: 1 }
  })
  const collar = fewer(
    placesOf(COLLAR, 99, [
      [
        [0, 0],
        [LONG, 0],
      ],
    ]),
  )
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
        across = Math.min(across, INNER)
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
      wrap(mesh, cut, arm, spotAt, print)
      wrap(mesh, cut, collar, spotAt, print, filled(cut))
      const [a, b] = turned(...SCREW)
      screw(
        mesh,
        [x + a, y + b, 0],
        TURNED,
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
