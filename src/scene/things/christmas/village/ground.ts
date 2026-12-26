import type { Mesh, Point } from '../../../geometry'
import { curve } from '../../shapes'
import { skin } from './forms'

/** How far out the snow lies, just clear of the glass, and how far down. */
const REACH = 94.3
const DEEP = -76
/** As many as the glass and its ring have, or there would be gaps between them. */
export const AROUND = 48

const bump = (x: number, z: number, wide: number) =>
  Math.exp(-(x * x + z * z) / (2 * wide * wide))

/** How high the snow lies, from the middle of the glass. */
export const groundAt = (x: number, z: number) =>
  -52 +
  13 * bump(x - 10, z + 14, 38) +
  9 * bump(x + 52, z + 14, 26) +
  8 * bump(x - 74, z + 4, 24) +
  1.8 * Math.sin(x * 0.075 + 1) * Math.cos(z * 0.05)

/** What takes some light from the snow around it, and how far that reaches. */
export type Foot = { at: [x: number, z: number]; wide: number }

const openAt = (x: number, z: number, feet: Foot[]) =>
  feet.reduce(
    (open, { at, wide }) => open * (1 - 0.6 * bump(x - at[0], z - at[1], wide)),
    1,
  )

/** The snow: a soft hill, and all there is of it below that. */
export function ground(mesh: Mesh, feet: Foot[]) {
  const rim = (angle: number): Point => {
    const [s, c] = [Math.sin(angle), Math.cos(angle)]
    let [r, y] = [REACH, 0]
    for (let i = 0; i < 6; i++) {
      y = groundAt(s * r, c * r)
      r = Math.sqrt(REACH * REACH - y * y)
    }
    return [s * r, y, c * r]
  }
  const spot = (u: number, v: number): Point => {
    const [x, , z] = rim(u * Math.PI * 2)
    // Not quite to the middle, where no way would be sideways.
    const near = 0.01 + 0.99 * (1 - v)
    return [x * near, groundAt(x * near, z * near), z * near]
  }
  skin(mesh, [AROUND, 8], spot, (u, v) => {
    const [x, , z] = spot(u, v)
    return openAt(x, z, feet)
  })
  // Down along the glass.
  mesh.grid(AROUND, 4, (u, v) => {
    const angle = u * Math.PI * 2
    const top = Math.asin(rim(angle)[1] / REACH)
    const down = Math.asin(DEEP / REACH)
    const a = down + (top - down) * v
    const [s, y, c] = [Math.sin(angle), Math.sin(a), Math.cos(angle)]
    const flat = Math.cos(a)
    const spot = [s * flat, y, c * flat].map((m) => m * REACH) as Point
    // It turns towards the top as heaped snow does, or it would look like a bowl.
    const n: Point = [s * flat, y + 1.1 * v * v, c * flat]
    return [spot, n, 0, 0, 0.6 + 0.4 * v]
  })
}

/** Where feet have trodden the snow down, along these spots. */
export function path(
  mesh: Mesh,
  feet: Foot[],
  line: [x: number, z: number][],
  wide: number,
) {
  const way = curve(
    line.map(([x, z]): Point => [x, 0, z]),
    4,
  )
  mesh.grid(4, way.length - 1, (u, v) => {
    const i = Math.round(v * (way.length - 1))
    const [a, b] = [way[Math.max(0, i - 1)], way[i + 1] ?? way[i]]
    const long = Math.hypot(b[0] - a[0], b[2] - a[2])
    const [ax, az] = [(b[2] - a[2]) / long, (a[0] - b[0]) / long]
    const x = way[i][0] + ax * wide * (u - 0.5)
    const z = way[i][2] + az * wide * (u - 0.5)
    // It is lit as if it were hollow, and at its edges just as the snow beside it.
    const y = groundAt(x, z)
    const hollow = 0.6 * Math.sin(u * Math.PI * 2)
    const n: Point = [
      y - groundAt(x + 1, z) + ax * hollow,
      1,
      y - groundAt(x, z + 1) + az * hollow,
    ]
    const open = openAt(x, z, feet) * (1 - 0.7 * Math.sin(u * Math.PI))
    return [[x, y + 0.35, z], n, 0, 0, open]
  })
}
