import type { Mesh } from '../geometry'
import { mould } from '../room/profile'
import { GRAIN, POST, type Case, type Rect } from './joinery'

/** How far forward the front of a drawer is, and what is between two of them. */
export const FRONT = 29
const BETWEEN = 33
const STILE = 24
/** What is left open around a drawer, and the thin round strip along its edge. */
const GAP = 1.6
const STRIP = 2.6
/** A drawer is about this wide. */
const WIDE = 440

/** Where each drawer is, between the uprights. */
export function drawersOf({ end, under, low, posts }: Case): Rect[] {
  const all = [-end + POST / 2, ...posts, end - POST / 2]
  return all.slice(1).flatMap((to, i) => {
    const [left, right] = [all[i] + POST / 2, to - POST / 2]
    const count = Math.max(1, Math.round((right - left) / WIDE))
    const wide = (right - left - (count - 1) * STILE) / count
    return Array.from({ length: count }, (_, n): Rect => {
      const x = left + n * (wide + STILE)
      return [x + GAP, low + GAP, x + wide - GAP, under - GAP]
    })
  })
}

/** The fronts of the drawers under the lowest shelf, and what is between them. */
export function drawers(mesh: Mesh, body: Case) {
  const { under, low, end } = body
  const all = drawersOf(body)
  // Dark behind the gaps.
  mesh.box([-end + 20, low, -40], [end - 20, under, 10], 1, GRAIN[0], 0.2)
  all.forEach(([left, foot, right, high], i) => {
    mesh.box([left, foot, 0], [right, high, FRONT], 1, GRAIN[0], 0.36)
    const next = all[i + 1]
    if (next && next[0] - right < 2 * GAP + STILE + 1)
      mesh.box(
        [right + GAP, low, 0],
        [next[0] - GAP, under, BETWEEN],
        1,
        GRAIN[0],
        0.6,
      )
  })
  strips(mesh, all)
}

/** The round strip along the edge of each drawer. */
function strips(mesh: Mesh, all: Rect[]) {
  for (const [left, low, right, high] of all)
    mould(
      mesh,
      [
        [0, 0],
        [0, STRIP],
        [0, STRIP, 1],
        [2 * STRIP, STRIP],
        [2 * STRIP, 0],
      ],
      [
        [left, low],
        [right, low],
        [right, high],
        [left, high],
      ],
      { z: FRONT, closed: true, grain: GRAIN, shift: [0.2, 0.44] },
    )
}
