import { unit, type Mesh, type Point } from '../../geometry'

/** Adds a thin stem or stalk, `half` as wide as that. It always shows its broad side to
 * the reader. `tone` is its colour, and `open` how much light gets to it. */
export function thread(
  mesh: Mesh,
  line: Point[],
  half: number,
  tone: number,
  open: number,
) {
  const first = mesh.size
  for (let i = 0; i < line.length; i++) {
    const at = line[i]
    const a = line[Math.max(0, i - 1)]
    const b = line[Math.min(line.length - 1, i + 1)]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const x = (b[1] - a[1]) / long
    const y = (a[0] - b[0]) / long
    for (let side = -1; side <= 1; side += 2) {
      const [ax, ay] = [side * x, side * y]
      const [px, py] = [at[0] + ax * half, at[1] + ay * half]
      mesh.put(px, py, at[2], 0.7 * ax, 0.7 * ay + 0.2, 0.7, tone, 0.5, open)
    }
    const n = first + i * 2
    if (!i) continue
    mesh.triangle(n - 2, n - 1, n + 1)
    mesh.triangle(n - 2, n + 1, n)
  }
}

/** A spot on a stem: how far along that is, from 0 to 1, and the way it goes there. */
export type Spot = { t: number; at: Point; way: Point }

/** Spots along a line that are about so far apart. The first is that far along it, from
 * 0 to 1, and the last is its end. */
export function along(line: Point[], from: number, apart: number): Spot[] {
  const far = [0]
  for (let i = 1; i < line.length; i++)
    far.push(far[i - 1] + Math.hypot(...between(line[i - 1], line[i])))
  const long = far[line.length - 1]
  const count = Math.max(1, Math.round((long * (1 - from)) / apart))
  const spots: Spot[] = []
  for (let i = 0, on = 1; i <= count; i++) {
    const t = from + (1 - from) * (i / count)
    while (on < line.length - 1 && far[on] < t * long) on++
    const a = line[on - 1]
    const way = between(a, line[on])
    const part = (t * long - far[on - 1]) / (far[on] - far[on - 1])
    const at: Point = [
      a[0] + way[0] * part,
      a[1] + way[1] * part,
      a[2] + way[2] * part,
    ]
    spots.push({ t, at, way: unit(way) })
  }
  return spots
}

const between = (a: Point, b: Point): Point => [
  b[0] - a[0],
  b[1] - a[1],
  b[2] - a[2],
]
