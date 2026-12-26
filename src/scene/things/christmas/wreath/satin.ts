import { spotOf } from '../../../bricks/palette'
import { cross, unit, type Mesh, type Point } from '../../../geometry'

/** Where a ribbon is: `t` along it, and `s` from one of its edges (-1) to the other. */
export type Silk = (t: number, s: number) => Point

type Piece = {
  columns: number
  rows: number
  /** The part of it that is in sight, along it. */
  from?: number
  to?: number
  /** Whether that is seen from its other side, as inside a loop. */
  isInside?: boolean
}

/** Its colour, and that in the shade inside a loop. */
const RED = spotOf(1, 'ruby')
const DEEP = spotOf('garnet', 'ruby')
/** How far apart two spots are that say which way it faces between them. */
const NEAR = 0.01

/** A spot so far along a line. */
export function along(line: Point[], t: number): Point {
  const last = line.length - 1
  const n = Math.min(last - 1, Math.floor(t * last))
  const by = t * last - n
  return line[n].map((at, axis) => at + (line[n + 1][axis] - at) * by) as Point
}

const between = (a: Point, b: Point) => b.map((n, i) => n - a[i]) as Point

/** Red satin that lies like that. Less light gets to where it is tied. */
export function satin(
  mesh: Mesh,
  silk: Silk,
  { columns, rows, from = 0, to = 1, isInside }: Piece,
) {
  mesh.grid(columns, rows, (u, v) => {
    const [t, s] = [from + (to - from) * v, u * 2 - 1]
    const [before, after] = [Math.max(0, t - NEAR), Math.min(1, t + NEAR)]
    const down = between(silk(before, s), silk(after, s))
    const across = between(silk(t, s - NEAR), silk(t, s + NEAR))
    const facing = unit(isInside ? cross(across, down) : cross(down, across))
    const open = isInside ? 0.3 : 0.4 + 0.6 * Math.min(1, t * 3)
    return [silk(t, s), facing, isInside ? DEEP : RED, 0.5, open]
  })
}
