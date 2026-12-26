import type { Mesh } from '../geometry'
import type { Spot } from '../room/outline'
import { mould } from '../room/profile'
import {
  dim,
  GRAIN,
  openBy,
  POST,
  SHELF,
  UPRIGHT,
  type Case,
  type Rect,
} from './joinery'

/** How far forward the front of a drawer is, and what is between two of them. */
export const FRONT = 29
const BETWEEN = 33
const STILE = 24
/** And what they stand on, right in front of them. */
const LEDGE = 46
/** What is left open around a drawer, and the thin round strip along its edge. */
const GAP = 1.6
const STRIP = 2.6
const strip: Spot[] = [
  [0, 0],
  [0, STRIP],
  [0, STRIP, 1],
  [2 * STRIP, STRIP],
  [2 * STRIP, 0],
]
/** A drawer is about this wide. */
const WIDE = 440
/** The light changes fastest close to the edge of a front. */
const CUTS = [0, 7, 20, 60]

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

/** Its front, with more corners along its edges. */
function front(mesh: Mesh, [left, low, right, high]: Rect, shift: number) {
  const lines = (from: number, to: number) => [
    ...CUTS.map((n) => from + n),
    ...CUTS.map((n) => to - n).reverse(),
  ]
  const [across, up] = [lines(left, right), lines(low, high)]
  mesh.grid(across.length - 1, up.length - 1, (u, v) => {
    const x = across[Math.round(u * (across.length - 1))]
    const y = up[Math.round(v * (up.length - 1))]
    const beside = UPRIGHT - FRONT
    return [
      [x, y, FRONT],
      [0, 0, 1],
      x / GRAIN[0] + shift,
      y / GRAIN[1] + shift,
      openBy(x - left + GAP, beside) * openBy(right - x + GAP, beside),
    ]
  })
}

/** The fronts of the drawers under the lowest shelf, and what is between them. */
export function drawers(mesh: Mesh, body: Case) {
  const { under, low, end } = body
  const all = drawersOf(body)
  // Dark behind the gaps.
  mesh.box([-end + 20, low, -40], [end - 20, under, 10], 1, GRAIN[0], 0.2)
  all.forEach((rect, i) => {
    const [left, foot, right, high] = rect
    mesh.box([left, foot, 0], [right, high, FRONT - 1], 1, GRAIN[0], 0.36)
    front(mesh, rect, 0.36)
    const next = all[i + 1]
    if (next && next[0] - right < 2 * GAP + STILE + 1)
      mesh.box(
        [right + GAP, low, 0],
        [next[0] - GAP, under, BETWEEN],
        1,
        GRAIN[0],
        0.6,
      )
    mould(
      mesh,
      strip,
      [
        [left, foot],
        [right, foot],
        [right, high],
        [left, high],
      ],
      { z: FRONT, closed: true, grain: GRAIN, shift: [0.2, 0.44] },
    )
  })
  // The shelf over them and what they stand on are further forward.
  dim(
    mesh,
    0,
    (_, y, z) =>
      openBy(under - y, SHELF - z) * openBy(y - low, (LEDGE - z) * 0.7),
  )
}
