import { unit, type Mesh, type Point } from '../geometry'

type Bent = {
  steps?: number
  /** From how far along it is cut more and more level, up to its mouth. */
  level?: number
}

/** Where a line is after so much of it, from 0 to 1, and which way it goes there. */
function along(line: Point[], far: number) {
  const last = line.length - 1
  const at = Math.max(0, Math.min(1, far)) * last
  const i = Math.min(last - 1, Math.floor(at))
  const between = (a: Point, b: Point) =>
    a.map((n, axis) => n + (b[axis] - n) * (at - i)) as Point
  const way = (j: number) => {
    const [from, to] = [line[Math.max(0, j - 1)], line[Math.min(last, j + 1)]]
    return to.map((n, axis) => n - from[axis]) as Point
  }
  return {
    spot: between(line[i], line[i + 1]),
    way: unit(between(way(i), way(i + 1))),
  }
}

/**
 * Round as from a lathe, but along a line that bends. `outline` has pairs of how wide it
 * is and how far along, from 0 to 1. That may go back again, for a mouth one can see into.
 */
export function spout(
  mesh: Mesh,
  line: Point[],
  outline: [wide: number, far: number][],
  { steps = 14, level = 1 }: Bent = {},
) {
  const long = line
    .slice(1)
    .map((to, i) => Math.hypot(...to.map((n, axis) => n - line[i][axis])))
    .reduce((sum, n) => sum + n)
  const last = outline.length - 1
  // Worked out once for all that is around it there, as that is most of the work.
  const rings = outline.map(([wide, far], i) => {
    const [before, after] = [
      outline[Math.max(0, i - 1)],
      outline[Math.min(last, i + 1)],
    ]
    const [run, rise] = [(after[1] - before[1]) * long, before[0] - after[0]]
    const size = Math.hypot(run, rise) || 1
    const cut = level < 1 ? Math.max(0, (far - level) / (1 - level)) : 0
    return {
      wide,
      far,
      cut,
      run: run / size,
      rise: rise / size,
      ...along(line, far),
    }
  })
  return mesh.grid(steps, last, (u, v) => {
    const { wide, far, cut, run, rise, spot, way } = rings[Math.round(v * last)]
    // Two ways across it: in the plane it bends in, and towards the reader.
    const [x, y, z] = way
    const flat = Math.hypot(x, y) || 1
    const [over, up] = [x / flat, y / flat]
    const [c, s] = [Math.cos(u * Math.PI * 2), Math.sin(u * Math.PI * 2)]
    const out = [up * c + over * z * s, -over * c + up * z * s, -flat * s]
    const slide = (-wide * out[1] * cut) / (y || 1)
    return [
      spot.map((n, i) => n + out[i] * wide + way[i] * slide) as Point,
      out.map((n, i) => n * run + way[i] * rise) as Point,
      ...([u, far] as const),
    ]
  })
}
