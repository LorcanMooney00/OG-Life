import { Mesh, type Point } from '../../../geometry'

/** How large the glass is, and where the foot holds it, from its middle. Each spot of it has
 * that with it, as a ball turns to whoever looks at it, see `toReader`. */
const RADIUS = 95
export const HELD = -56
const LOW = Math.asin(HELD / RADIUS)

/** Half of the ball, and how open each spot of it is. */
function half(
  [x, y, z]: Point,
  way: 1 | -1,
  [columns, rows]: [number, number],
  open: (n: Point) => number,
) {
  return new Mesh().grid(columns, rows, (u, v) => {
    const a = (u - 0.5) * Math.PI
    const up = LOW + v * (Math.PI / 2 - LOW)
    const flat = Math.cos(up) * way
    const n: Point = [Math.sin(a) * flat, Math.sin(up), Math.cos(a) * flat]
    const [p, q, r] = n
    const spot: Point = [x + p * RADIUS, y + q * RADIUS, z + r * RADIUS]
    return [spot, n, RADIUS, 0, open(n)]
  })
}

/** The front, with a little of the cabin's light on it low down. It is made of so many
 * pieces that its outline has no corners, however close somebody comes. */
export const glass = (middle: Point) =>
  half(
    middle,
    1,
    [56, 40],
    ([x, y]) => 1 + 0.5 * Math.max(0, -y) * (0.3 + 0.7 * x * x),
  )

/** The back, which holds back most of what is behind it, as the evening in there
 * is dark. It thins out towards the edge, or it would not look like glass. */
export const night = (middle: Point) =>
  half(middle, -1, [48, 40], ([, y, z]) => {
    const deep = Math.min(1, -z * 8)
    return 1 - 0.95 * deep * (1 - 0.1 * Math.max(0, y))
  })
