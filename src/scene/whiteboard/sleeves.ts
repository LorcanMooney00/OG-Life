import type { Mesh, Point } from '../geometry'
import { placesOf, type Pair, type Place, type Spot } from '../room/outline'
import type { Plan } from '../room/plan'
import { edgeOf, walnutOf } from './frame'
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
const HEAD = 2.3
/** The head of a screw from its middle, and the shade that it stands in. */
const DOME: Spot[] = [
  [0, 1.2],
  [1, 1.1],
  [1.75, 0.75],
  [2.2, 0.25],
  [HEAD, -0.4],
]
const SLOT: Pair = [1.7, 0.32]
const TURNS = 20
export const BRASS = 60

/** The walnut's own outline, only further out. */
export const thicker = (cut: Place[], by: number) =>
  cut.map((place): Place => {
    const { at, way } = place
    return { ...place, at: [at[0] + way[0] * by, at[1] + way[1] * by] }
  })

/** The corners of the board in their sleeves of brass, which are screwed on. */
export function sleeves(mesh: Mesh, plan: Plan) {
  const { board } = plan
  const { left, right, top, foot } = edgeOf(board)
  const cut = thicker(placesOf(walnutOf(plan), 99), THICK)
  const swell = placesOf(SWELL, 99)
  const z = board.front
  for (const [i, [x, y]] of [
    [left, top],
    [right, top],
    [left, foot],
    [right, foot],
  ].entries()) {
    const inwards: Pair = [i % 2 ? -1 : 1, i < 2 ? -1 : 1]
    for (const isUp of [false, true]) {
      /** From along the arm and across it to the wall. */
      const turned = (along: number, across: number): Pair => {
        const [a, b] = isUp ? [across, along] : [along, across]
        return [a * inwards[0], b * inwards[1]]
      }
      wrap(
        mesh,
        cut,
        swell,
        (along, across) => {
          // Half of the way around the corner belongs to each arm. Inside of its middle
          // the two meet in an edge.
          const angle = Math.max(0, 1 - along / ROUND) * (Math.PI / 4)
          const [s, c] = [Math.sin(angle), Math.cos(angle)]
          const left = Math.max(0, ROUND - across)
          const [a, b] = turned(
            along < ROUND
              ? Math.max(across, ROUND - left * s)
              : Math.max(along, across),
            along < ROUND ? Math.max(across, ROUND - left * c) : across,
          )
          return {
            at: [x + a, y + b],
            along: turned(c, -s),
            across: turned(s, c),
          }
        },
        { z, grain: BRASS },
      )
      const [a, b] = turned(...SCREW)
      screw(mesh, cut, [x + a, y + b, z], turned(0, 1), 0.5 + 1.9 * i + +isUp)
    }
  }
  return mesh
}

/** How high the sleeve is that far across, and which way it faces there. */
function faceAt(cut: Place[], across: number) {
  const i = Math.max(
    1,
    cut.findIndex(({ at }) => at[0] >= across),
  )
  const [p, q] = [cut[i - 1], cut[i]]
  const t = (across - p.at[0]) / (q.at[0] - p.at[0] || 1)
  return {
    out: p.at[1] + (q.at[1] - p.at[1]) * t,
    way: q.way,
  }
}

/** A screw with a round head on the flat top of a sleeve. */
function screw(
  mesh: Mesh,
  cut: Place[],
  [x, y, z]: Point,
  across: Pair,
  turned: number,
) {
  const top = faceAt(cut, SCREW[1]).out
  const dome = placesOf(DOME, 99)
  mesh.grid(TURNS, dome.length - 1, (u, v) => {
    const { at, way } = dome[Math.round(v * (dome.length - 1))]
    const a = u * 2 * Math.PI
    const [c, s] = [Math.cos(a), Math.sin(a)]
    return [
      [x + at[0] * c, y + at[0] * s, z + top + at[1]],
      [way[0] * c, way[0] * s, way[1]],
      (x + at[0] * c) / BRASS,
      (y + at[0] * s) / BRASS,
      1 - 0.45 * v,
    ]
  })
  // The shade around it lies on the sleeve, and is as bright as that further out.
  mesh.grid(TURNS, 3, (u, v) => {
    const a = u * 2 * Math.PI
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const r = HEAD - 0.2 + 1.3 * v
    const over = r * (c * across[0] + s * across[1])
    const { out, way } = faceAt(cut, SCREW[1] + over)
    return [
      [x + r * c, y + r * s, z + out + 0.06],
      [way[0] * across[0], way[0] * across[1], way[1]],
      ...[(x + r * c) / BRASS, (y + r * s) / BRASS],
      0.35 + 0.65 * v,
    ] as [Point, Point, number, number, number]
  })
  const [c, s] = [Math.cos(turned), Math.sin(turned)]
  const [long, wide] = SLOT
  mesh.grid(4, 1, (u, v) => {
    const [a, b] = [(2 * u - 1) * long, (2 * v - 1) * wide]
    const [p, q] = [a * c - b * s, a * s + b * c]
    // It follows the head, and hardly any light gets into it.
    const high = 1.22 - 0.16 * a * a
    return [[x + p, y + q, z + top + high], [0, 0, 1], 0, 0, 0.05]
  })
}
