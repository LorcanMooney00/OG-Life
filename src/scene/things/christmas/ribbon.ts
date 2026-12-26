import type { Tone } from '../../bricks/palette'
import type { Mesh, Point } from '../../geometry'
import { add } from '../shapes'

type Silk = {
  /** From its middle to one of its edges, at each point of the line. */
  half: (t: number) => Point
  /** The side that `half` and the way it runs make the outside, and the other,
   * if that is ever in sight. */
  tones: [outside: Tone, inside?: Tone]
  /** How much light gets to its outside and its inside. */
  open?: (t: number) => [number, number]
  /** How deep a notch is cut in its end. */
  notch?: number
  /** How far it is hollow from edge to edge. */
  hollow?: number
  /** From one side of it to the other, halved. */
  thick?: number
  columns?: number
}
const cross = ([a, b, c]: Point, [x, y, z]: Point): Point => [
  b * z - c * y,
  c * x - a * z,
  a * y - b * x,
]
const unit = ([x, y, z]: Point): Point => {
  const long = Math.hypot(x, y, z) || 1
  return [x / long, y / long, z / long]
}

/** Satin along a line. */
export function ribbon(
  mesh: Mesh,
  line: Point[],
  {
    half,
    tones,
    open = () => [1, 1],
    notch = 0,
    hollow = 0.25,
    thick = 0,
    columns = 4,
  }: Silk,
) {
  const last = line.length - 1
  const layer = (m: Mesh, inside: number) =>
    m.grid(columns, last, (u, v) => {
      const i = Math.round(v * last)
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(last, i + 1)]]
      const way = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
      const side = half(v)
      const facing = unit(cross(side, way))
      const flat = unit(side)
      const s = u * 2 - 1
      const cut = notch * (1 - Math.abs(s)) * Math.max(0, v * 2 - 1)
      const face = inside ? -1 : 1
      const at = line[i].map(
        (n, axis) =>
          n + side[axis] * s + facing[axis] * face * thick - way[axis] * cut,
      ) as Point
      const bent = facing.map((n, axis) => n * face - flat[axis] * s * hollow)
      return [at, bent as Point, 0, 0, open(v)[inside]]
    })
  tones.forEach((tone, i) => add(mesh, (m) => layer(m, i), { tone }))
}
