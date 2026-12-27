import { cross, unit, type Mesh, type Point } from '../../geometry'
import { onTwine, spotOf } from './art'

/** One turn of its two strands is so many times as long as the twine is thick. */
const LAY = 9
/** Going round it: where on it, which way that faces, and how open it is. The strands
 * meet in two grooves, and light bends round each of them between its two edges. */
const [OUT, THICK, EDGE] = [0.42, 0.58, 0.95]
const [c, s] = [Math.cos(EDGE), Math.sin(EDGE)]
const strand: [number, number, number, number, number][] = [
  [OUT + THICK * c, -THICK * s, c, -s, 1],
  [OUT + THICK * c, THICK * s, c, s, 1],
  [0, 0.42, 0, 1, 0.5],
]
const round = [
  ...strand,
  ...strand.map(([x, y, p, q, open]) => [-x, -y, -p, -q, open]),
]

/** Points along a line, each as far from the next, and about `step`. */
function even(line: Point[], step: number) {
  const far = [0]
  for (let i = 1; i < line.length; i++)
    far.push(
      far[i - 1] +
        Math.hypot(...line[i].map((n, axis) => n - line[i - 1][axis])),
    )
  const long = far.at(-1)!
  const count = Math.max(1, Math.round(long / step))
  let i = 1
  return Array.from({ length: count + 1 }, (_, n) => {
    const to = (n / count) * long
    while (i < line.length - 1 && far[i] < to) i++
    const t = (to - far[i - 1]) / (far[i] - far[i - 1] || 1)
    return line[i - 1].map((m, axis) => m + t * (line[i][axis] - m)) as Point
  })
}

const less = (a: Point, b: Point) => a.map((n, axis) => n - b[axis]) as Point

/** Two strands of hemp twisted into each other. The corners go round with the strands, so
 * there can be few of them. */
export function twine(mesh: Mesh, path: Point[], radius: number) {
  const line = even(path, (radius * LAY) / 8)
  let side: Point = [0.3, 0.2, 1]
  let last = -1
  let ways: [Point, Point] = [side, side]
  mesh.grid(round.length, line.length - 1, (across, down) => {
    const row = Math.round(down * (line.length - 1))
    if (row !== last) {
      const way = unit(
        less(line[row + 1] ?? line[row], line[Math.max(0, row - 1)]),
      )
      // Square to where it goes, and otherwise as it was, for it to be twisted evenly.
      const over = unit(cross(way, side))
      side = unit(cross(over, way))
      ways = [side, over]
      last = row
    }
    const [x, y, p, q, open] =
      round[Math.round(across * round.length) % round.length]
    const turn = (row / 8) * 2 * Math.PI
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const spin = (a: number, b: number) =>
      ways[0].map(
        (n, axis) =>
          n * (a * cos - b * sin) + ways[1][axis] * (a * sin + b * cos),
      ) as Point
    const out = spin(x, y)
    return [
      line[row].map((n, axis) => n + out[axis] * radius) as Point,
      spin(p, q),
      ...onTwine((row * LAY) / 8 / 40, across),
      open,
    ]
  })
}

/** Its end, where the strands have come apart: a few hairs, each going its own way. */
function frayed(mesh: Mesh, path: Point[], radius: number) {
  const end = path.at(-1)!
  const way = unit(less(end, path.at(-3)!))
  const over = unit(cross(way, [0.1, 0.2, 1]))
  const front = cross(over, way)
  const [u, v] = spotOf('twine')
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4
    const wide = 0.25 + 0.16 * (i % 3)
    const long = radius * (2.6 + ((i * 1.7) % 1.9))
    const to = way.map(
      (n, axis) =>
        n + wide * (Math.cos(a) * over[axis] + 0.7 * Math.sin(a) * front[axis]),
    ) as Point
    mesh.grid(3, 2, (across, t) => {
      const b = -across * 2 * Math.PI
      const n = over.map(
        (m, axis) => m * Math.cos(b) + front[axis] * Math.sin(b),
      ) as Point
      const thin = radius * (0.42 - 0.34 * t)
      // They droop towards their ends.
      return [
        end.map(
          (m, axis) =>
            m +
            (t - 0.15) * long * (t * to[axis] + (1 - t) * way[axis]) +
            n[axis] * thin -
            (axis === 1 ? 0.25 * long * t * t : 0),
        ) as Point,
        ...([n, u, v, 1 - 0.3 * (1 - t)] as const),
      ]
    })
  }
}

/** A bare end of twine, with a frayed tip. */
export function loose(mesh: Mesh, path: Point[], radius: number) {
  twine(mesh, path, radius)
  frayed(mesh, path, radius)
}
