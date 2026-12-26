import type { Mesh, Point } from '../../../geometry'
import { add, curve } from '../../shapes'
import { baked } from './pastry'
import type { Stuff } from './stuff'

const RADIUS = 3.8
/** So many sides it has, and each stripe is so many of them wide. */
const SIDES = 12
const STRIPE = 3
/** How far along it one stripe goes while it winds round once. */
const PITCH = 21

/** From the bottom of the mug to the end of its crook, in steps of the same size. */
const line = even(
  curve(
    [
      [11, 80, -16],
      [14.4, 100, -17],
      [18, 119, -18],
      [20.6, 129.4, -18.4],
      [26.4, 136.6, -18.6],
      [34.6, 136.4, -18.6],
      [39.6, 129.6, -18.4],
      [40.4, 121, -18],
    ],
    6,
  ),
  PITCH / SIDES,
)

function even(from: Point[], step: number) {
  const all: Point[] = [from[0]]
  let left = step
  for (let i = 1; i < from.length; i++) {
    const [a, b] = [from[i - 1], from[i]]
    const long = Math.hypot(...a.map((n, axis) => b[axis] - n))
    let gone = 0
    while (long - gone >= left) {
      gone += left
      left = step
      all.push(a.map((n, x) => n + ((b[x] - n) * gone) / long) as Point)
    }
    left -= long - gone
  }
  return all
}

/** A candy cane that stands in the mug. */
export function cane({ pastry, tones }: Stuff) {
  for (let from = 0; from < SIDES; from += 2 * STRIPE) {
    add(tones, (m) => stripe(m, from), { tone: 'ruby' })
    stripe(pastry, from + STRIPE)
  }
}

/** One stripe that winds round it, and closes its end together with the others. */
function stripe(mesh: Mesh, from: number) {
  const last = line.length - 1
  const ends = [0.8, 0]
  mesh.grid(STRIPE, last + ends.length, (u, v) => {
    const row = Math.round(v * (last + ends.length))
    const i = Math.min(last, row)
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(last, i + 1)]]
    const long = Math.hypot(...a.map((n, axis) => b[axis] - n))
    const [x, y, z] = a.map((n, axis) => (b[axis] - n) / long)
    const flat = Math.hypot(x, y)
    // It moves on by one side with each row, so all of them meet in straight lines.
    const turn = ((from + u * STRIPE - i) / SIDES) * Math.PI * 2
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const n: Point = [
      (y * c + x * z * s) / flat,
      (-x * c + y * z * s) / flat,
      -flat * s,
    ]
    const end = row - last - 1
    const [r, on] = end < 0 ? [1, 0] : [ends[end], 1.2 + 0.8 * end]
    const at = line[i].map(
      (k, axis) => k + n[axis] * r * RADIUS + [x, y, z][axis] * on,
    )
    return [at as Point, end < 1 ? n : [x, y, z], baked(0), 0.5]
  })
}
