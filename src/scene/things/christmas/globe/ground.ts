import { unit, type Mesh, type Point } from '../../../geometry'
import { clamp } from '../../../easing'
import { flat, skin } from './forms'

/** How far out the snow lies, just clear of the glass, and how far down. */
const REACH = 94.2
/** Where it ends below. */
const LOW = 58
const AROUND = 68
const RINGS = 15
/** Where the way down from the door is, and how wide. */
export const STEPS = { x: 1, wide: 15, from: 21, to: 50 }

const bump = (x: number, z: number, wide: number) =>
  Math.exp(-(x * x + z * z) / (2 * wide * wide))
const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))

/** How high the snow lies, from the middle of the glass: level around the cabin,
 * and down to the front. */
export function groundAt(x: number, z: number) {
  const { x: middle, wide, from, to } = STEPS
  const fall = ease((z - 12) / 54)
  const trench =
    ease((wide * 0.72 - Math.abs(x - middle)) / 4) *
    ease((z - from + 4) / 4) *
    ease((to + 9 - z) / 9)
  return (
    -36.8 -
    18 * fall +
    5 * ease((Math.hypot(x, z) - 66) / 24) ** 2 +
    5 * bump(x + 56, z + 2, 22) +
    4 * bump(x - 60, z - 2, 20) +
    2.6 * bump(x + 26, z - 34, 13) +
    2.2 * bump(x - 32, z - 36, 14) -
    2.6 * trench +
    1.3 * Math.sin(x * 0.13 + z * 0.05) * Math.cos(z * 0.15 + 1) +
    0.9 * Math.sin(x * 0.26 - z * 0.12) * Math.sin(z * 0.27 + x * 0.08)
  )
}

/** What takes some light from the snow around it, and how far that reaches. */
export type Foot = { at: [x: number, z: number]; wide: number }

/** The snow, up to the glass and a little way down along it. */
export function ground(mesh: Mesh, feet: Foot[]) {
  // More of it to the front, where the light falls on it.
  const angle = (u: number) => {
    const a = u * Math.PI * 2
    return a - 0.62 * Math.sin(a)
  }
  const rim = (a: number): Point => {
    const [s, c] = [Math.sin(a), Math.cos(a)]
    let [r, y] = [REACH, 0]
    for (let i = 0; i < 5; i++) {
      y = groundAt(s * r, c * r)
      r = Math.sqrt(REACH * REACH - y * y)
    }
    return [s * r, y, c * r]
  }
  const spot = (u: number, v: number): Point => {
    const [x, , z] = rim(angle(u))
    // Nobody sees what is under the cabin.
    const near = 0.2 + 0.8 * (1 - v)
    return [x * near, groundAt(x * near, z * near), z * near]
  }
  skin(mesh, [AROUND, RINGS], spot, (u, v) => {
    const [x, , z] = spot(u, v)
    let open = 1
    for (const { at, wide } of feet)
      open *= 1 - 0.6 * bump(x - at[0], z - at[1], wide)
    return open
  })
  // Heaped against the glass, so it turns over to it.
  return mesh.grid(AROUND, 3, (u, v) => {
    const [x, y, z] = rim(angle(u))
    const down = y - (1 - v) * (y + LOW)
    const out = Math.sqrt(REACH * REACH - down * down) / Math.hypot(x, z)
    const n = unit([(0.5 * x) / REACH, 0.5 + 1.4 * v * v, z / REACH])
    return [[x * out, down, z * out], n, 0, 0, 0.55 + 0.6 * v]
  })
}

/** Wooden steps down into the snow. */
export function steps(wood: Mesh, snow: Mesh) {
  const { x, wide, from, to } = STEPS
  const count = 5
  const deep = (to - from) / count
  for (let i = 0; i < count; i++) {
    const [z, y] = [from + i * deep, -36.4 - i * 2.55]
    const [l, r] = [x - wide / 2, x + wide / 2]
    flat(wood, [l, y, z + deep], [[wide, 0, 0], [0, 0, -deep]], [4, 1], (_, v) => 1 - 0.55 * v) // prettier-ignore
    flat(wood, [l, y - 2.7, z + deep], [[wide, 0, 0], [0, 2.7, 0]], [4, 1], (_, v) => 0.25 + 0.5 * v) // prettier-ignore
    for (const [side, long] of [
      [l - 0.6, 3.4 + (i % 2)],
      [r - 2.6 - (i % 3) * 0.6, 3.6],
    ])
      // prettier-ignore
      snow.lathe(
        [
          [long * 0.62, -0.6],
          [long * 0.56, 0.7],
          [long * 0.3, 1.5],
          [0, 1.7],
        ],
        ...([side + long * 0.4, y, z + deep * 0.5] as Point),
        8,
      )
  }
}
