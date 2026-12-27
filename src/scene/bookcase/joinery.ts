import { place, STRIDE, type Mesh, type Point } from '../geometry'
import type { Pair, Spot } from '../room/outline'
import { mould } from '../room/profile'
import { move } from '../things/shapes'

/**
 * What the parts around the shelves are made for. All sizes here are those of the code,
 * for a 390-wide shelf, from the middle of the books.
 */
export type Case = {
  /** How far from the middle the bookends are. */
  books: number
  /** How far it goes to either side, and back to the wall. */
  end: number
  rear: number
  /** Where the board over the books begins, and how far up one sees from the shelves. */
  top: number
  brow: number
  /** Below the lowest shelf, on the lower board, and the lower edge of that. */
  under: number
  low: number
  foot: number
  /** The middle of each upright between the two ends, and how high each shelf is. */
  posts: number[]
  shelves: number[]
}

/** How wide an upright is, and how far forward it stands, and the shelves. */
export const POST = 38
export const UPRIGHT = 34
export const SHELF = 40
/** And the board over the books. */
export const FASCIA = 24
/** After how much of it the picture of the wood begins anew, along the grain and across. */
export const GRAIN: Pair = [570, 356]
/** How far edges are worn off. */
export const WORN = 1.2

type Wrap = {
  /** How far out to either side it lies on, and how far forward. */
  end: number
  front: number
  rear: number
  /** How high its outline begins. */
  at: number
  shift?: Pair
  soft?: number
  beside?: Pair[][]
}
/**
 * A moulding that goes around the front of the case and along both of its ends. Its
 * `outline` is from the top down: how far out a spot is, and how high.
 */
export function wrap(
  mesh: Mesh,
  outline: Spot[],
  { end, front, rear, at, shift, soft = WORN, beside }: Wrap,
) {
  const start = mesh.data.length
  const path: Pair[] = [
    [end, -rear],
    [end, -front],
    [-end, -front],
    [-end, -rear],
  ]
  mould(mesh, outline, path, { grain: GRAIN, shift, soft, beside })
  // It was laid out as one sees it from above.
  move(mesh.data, start, place([0, at, 0], 1, 0, -90))
  return mesh
}

/** Turns what was added since `start` to the right end of the case. */
export function toEnd(mesh: Mesh, start: number, at: Point) {
  move(mesh.data, start, place(at, 1, 90))
}

/** Adds all that came since `start`, counted in `data` and in `corners`, once more on
 * the other side, as in a mirror. */
export function mirrored(mesh: Mesh, [start, first]: Pair) {
  const { data, corners, size } = mesh
  const on = size - start / STRIDE
  for (let i = start; i < data.length; i += STRIDE) mesh.copy(data, i)
  const { data: all } = mesh
  for (let i = data.length; i < all.length; i += STRIDE) {
    all[i] *= -1
    all[i + 3] *= -1
  }
  for (let i = first; i < corners.length; i += 3)
    mesh.triangle(corners[i] + on, corners[i + 2] + on, corners[i + 1] + on)
}
/** Where a mesh ends by now, for `mirrored` and `again`. */
export const mark = ({ data, corners }: Mesh): Pair => [
  data.length,
  corners.length,
]
/** Adds what is between these two marks once more, so far to the right of it. */
export function again(
  mesh: Mesh,
  [start, first]: Pair,
  [end, last]: Pair,
  by: number,
) {
  const { data, corners, size } = mesh
  const on = size - start / STRIDE
  for (let i = start; i < end; i += STRIDE) mesh.copy(data, i)
  const { data: all } = mesh
  for (let i = data.length; i < all.length; i += STRIDE) all[i] += by
  for (let i = first; i < last; i++) mesh.corner(corners[i] + on)
}

/** What is left of the light so far away from something that stands out so much. */
export const openBy = (far: number, out: number) =>
  out > 0 ? (1 + far / Math.hypot(far, out)) / 2 : 1
/** Takes light from all that was added since `start`, by where it is. */
export function dim(
  { data }: Mesh,
  start: number,
  light: (x: number, y: number, z: number) => number,
) {
  for (let i = start; i < data.length; i += STRIDE)
    data[i + 8] *= light(data[i], data[i + 1], data[i + 2])
}

export type Rect = [left: number, low: number, right: number, high: number]
type Face = { z: number; open?: number; upright?: boolean; shift?: Pair }

/** A flat piece of wood that faces the reader, with its grain along it or up it. */
export function face(
  mesh: Mesh,
  [left, low, right, high]: Rect,
  { z, open = 1, upright = false, shift = [0, 0] }: Face,
) {
  return mesh.grid(1, 1, (u, v) => {
    const x = left + (right - left) * u
    const y = low + (high - low) * v
    const [along, across] = upright ? [y, x] : [x, y]
    return [
      [x, y, z],
      [0, 0, 1],
      along / GRAIN[0] + shift[0],
      across / GRAIN[1] + shift[1],
      open,
    ]
  })
}

/** From the edge of a panel in: a thin round one, down to the wood behind it, and up a
 * slope to its field. */
const SUNK: Spot[] = [
  [0, 0],
  [0.6, 0, 0.9],
  [4.4, -0.6],
  [4.4, -7],
  [6, -7],
  [18, -3],
  [18, -2],
  [19, -2],
]
/**
 * A panel that lies a little lower than what is around it, and the small moulding along
 * its edge. `z` is how far forward its frame is.
 */
export function panel(
  mesh: Mesh,
  [left, low, right, high]: Rect,
  { z, upright, shift = [0, 0] }: Face,
) {
  const [inner, deep] = SUNK.at(-1)!
  mould(
    mesh,
    SUNK,
    [
      [left, low],
      [right, low],
      [right, high],
      [left, high],
    ],
    { z, closed: true, grain: GRAIN, shift, soft: 0.8 },
  )
  return face(mesh, [left + inner, low + inner, right - inner, high - inner], {
    z: z + deep,
    upright,
    shift,
  })
}
