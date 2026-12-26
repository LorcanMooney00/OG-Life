import { place, type Mesh } from '../../../geometry'
import { add, curve } from '../../shapes'
import { along, satin, type Silk } from './satin'

/** The middle of one loop, from the knot out in front, around, and back behind. */
const LOOP = curve(
  [
    [2, 0, 7],
    [13, 1, 14],
    [25, 2.5, 15],
    [33, 4.5, 9],
    [34, 7, 2],
    [25, 9, -1],
    [12, 7, 0],
    [2, 2, 3],
  ],
  2,
)
/** And that of one of its ends, which hangs down from there. */
const END = curve(
  [
    [2, -3, 6],
    [6, -12, 6],
    [9, -24, 11],
    [14, -38, 7],
  ],
  3,
)

/** The knot gathers it in folds, which are this deep. */
const folds = (s: number, deep: number) => deep * Math.cos(s * Math.PI * 2.5)

/** Upright, and widest and roundest where it is furthest from the knot. */
const loop: Silk = (t, s) => {
  const [x, y, z] = along(LOOP, t)
  const out = Math.sin(Math.PI * t)
  const wide = 3.2 + 7.4 * out ** 0.8
  const deep = folds(s, 1.5 * (1 - out) ** 1.4) - out * s * s
  return [x + 3 * out ** 3 * (1 - s * s), y + s * wide, z + deep]
}

/** With a notch cut in it. */
const end: Silk = (t, s) => {
  const [x, y, z] = along(END, t)
  const wide = 3 + 3.2 * Math.min(1, t * 2.4)
  const notch = 5.5 * (1 - Math.abs(s)) * Math.max(0, t * 2 - 1)
  const deep = folds(s, 1.2 * (1 - t) ** 2) - s * s
  return [x + s * wide, y + notch, z + deep]
}

/** Wrapped around the middle, from under it to over it. */
const knot: Silk = (t, s) => {
  const turn = (t - 0.5) * Math.PI
  const [up, out] = [Math.sin(turn), Math.max(0, Math.cos(turn)) ** 0.6]
  const deep = folds(s, 0.5 * out) - s * s
  return [-s * (4 + 0.6 * out), 5.8 * up, 7 + 6.5 * out + deep]
}

/** How far each half of it is lifted, and how large it is, or they would be alike. */
const halves = [
  { way: 1, lift: 1, size: 1 },
  { way: -1, lift: 5, size: 0.95 },
]

/** A bow of wide satin ribbon, with its knot in the middle. */
export function bow(mesh: Mesh) {
  const half = (m: Mesh) => {
    satin(m, end, { columns: 4, rows: 9 })
    satin(m, loop, { columns: 6, rows: 8, to: 0.54 })
    satin(m, loop, { columns: 2, rows: 5, from: 0.46, isInside: true })
  }
  for (const { way, lift, size } of halves) {
    const to = place([0, 0, 0], size, 0, 0, lift * way)
    for (let i = 0; i < 3; i++) to[i] *= way
    add(mesh, half, { to })
  }
  satin(mesh, knot, { columns: 6, rows: 6 })
}
