import { Mesh, rectangle } from '../geometry'
import type { Pair, Spot } from '../room/outline'
import type { Block, Plan } from '../room/plan'
import { mould } from '../room/profile'
import { OUT, STRIP, WALNUT } from './shapes'

/** After how much of it the grain begins anew, along and across. It is finer than that
 * of the bookcase, as the wood is for something so slim. */
export const GRAIN: Pair = [420, 250]
/** Far enough for its light not to matter. */
const FAR = 900
/** How far from the corners the wood begins, which nobody sees. */
const IN_SLEEVE = 44

export const flat = (spots: Spot[]) => spots.map(([a, b]): Pair => [a, b])

/** The outer edge of the frame, all around. */
export const edgeOf = ({ left, right, top, foot }: Block) => ({
  ...{ left: left - OUT, right: right + OUT },
  ...{ top: top + OUT, foot: foot - OUT },
})

/** The walnut from the wall on. */
export function walnutOf({ board, wall }: Plan): Spot[] {
  const deep = board.front - wall
  return [[0, -deep], ...WALNUT]
}

function around(board: Block) {
  const { left, foot, right, top } = edgeOf(board)
  return rectangle(left, foot, right, top, 0)
}

/** The four sides of walnut, each out of a piece of its own, with the grain along it.
 * They end in the sleeves at the corners. */
export function frame(mesh: Mesh, plan: Plan) {
  const { board, wall } = plan
  const deep = board.front - wall
  const enamel: Pair[] = [
    [24, 0],
    [FAR, 0],
  ]
  const plaster: Pair[] = [
    [-FAR, -deep],
    [0, -deep],
  ]
  const corners = around(board)
  const cut = walnutOf(plan)
  corners.forEach(([x, y], i) => {
    const [a, b] = corners[(i + 1) % 4]
    const [right, up] = [Math.sign(a - x) * IN_SLEEVE, Math.sign(b - y) * IN_SLEEVE]
    const path: Pair[] = [
      [x + right, y + up],
      [a - right, b - up],
    ]
    mould(mesh, cut, path, {
      ...{ z: board.front, soft: 99, grain: GRAIN },
      shift: [0.29 * i, 0.21 * i],
      beside: [flat(STRIP), enamel, plaster],
    })
  })
  return mesh
}

/** The strip of brass along the inside of it. */
export const strip = (mesh: Mesh, { board }: Plan) =>
  mould(mesh, STRIP, around(board), {
    ...{ z: board.front, closed: true, soft: 99, grain: [60, 60] },
    beside: [flat(WALNUT)],
  })
