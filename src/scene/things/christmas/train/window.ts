import type { Mesh, Point } from '../../../geometry'
import { curve, tube } from '../../shapes'

/** From where to where it is, and how high its sill and its arch are. */
const [LEFT, RIGHT, SILL, ARCH] = [10, 30, 43, 55]
const R = (RIGHT - LEFT) / 2
/** How thick the wall around it is. */
const THICK = 4.5

type Wall = {
  /** From its left lower corner to the right upper one. */
  low: [x: number, y: number]
  high: [x: number, y: number]
  z: number
  /** How round its upright edges are. */
  round: number
}

/** The side of the cab that one sees, with its window cut out. */
export function wall(
  mesh: Mesh,
  { low: [x0, low], high: [x1, high], z, round }: Wall,
) {
  const flat = (
    [columns, rows]: [number, number],
    at: (u: number, v: number) => [x: number, y: number],
  ) =>
    mesh.grid(columns, rows, (u, v) => [
      [...at(u, v), z],
      [0, 0, 1],
      ...([0, 0] as const),
    ])
  const [l, r] = [x0 + round, x1 - round]
  const up = (v: number) => low + (high - low) * v
  flat([1, 6], (u, v) => [l + (LEFT - l) * u, up(v)])
  flat([1, 6], (u, v) => [RIGHT + (r - RIGHT) * u, up(v)])
  flat([4, 2], (u, v) => [LEFT + 2 * R * u, low + (SILL - low) * v])
  flat([16, 3], (u, v) => {
    const a = Math.PI * (1 - u)
    const y = ARCH + R * Math.sin(a)
    return [LEFT + R + R * Math.cos(a), y + (high - y) * v]
  })
  for (const way of [-1, 1])
    mesh.grid(3, 6, (u, v) => {
      const [s, c] = [Math.sin((u * Math.PI) / 2), Math.cos((u * Math.PI) / 2)]
      const x = (way < 0 ? l : r) + way * round * s
      return [[x, up(v), z - round + round * c], [way * s, 0, c], 0, 0]
    })
  // How thick it is, all the way round the window.
  const line = outline()
  mesh.grid(line.length - 1, 2, (u, v) => {
    const [x, y, p, q] = line[Math.round(u * (line.length - 1))]
    return [[x, y, z - THICK * v], [p, q, 0.1], 0, 0, 0.9 - 0.6 * v]
  })
}

type Spot = [x: number, y: number, p: number, q: number]

/** Round the window: each spot, and which way it faces there. */
function outline(): Spot[] {
  const arch = Array.from({ length: 17 }, (_, i): Spot => {
    const a = (Math.PI * i) / 16
    const [c, s] = [Math.cos(a), Math.sin(a)]
    return [LEFT + R + R * c, ARCH + R * s, -c, -s]
  })
  return [
    [LEFT, SILL, 0, 1],
    [RIGHT, SILL, 0, 1],
    [RIGHT, SILL, -1, 0],
    ...arch,
    [LEFT, SILL, 1, 0],
  ]
}

/** A thin line of brass around it, and one for its sill. */
export function frame(mesh: Mesh, z: number) {
  const r = R + 2
  const arch = Array.from({ length: 11 }, (_, i): Point => {
    const a = Math.PI * (1 - (i + 1) / 12)
    return [LEFT + R + r * Math.cos(a), ARCH + r * Math.sin(a), z]
  })
  const line: Point[] = [
    [LEFT - 2, SILL - 2, z],
    [LEFT - 2, ARCH, z],
    ...arch,
    [RIGHT + 2, ARCH, z],
    [RIGHT + 2, SILL - 2, z],
  ]
  tube(mesh, curve(line, 1), 0.7, 5)
  const sill: Point[] = [
    [LEFT - 3.2, SILL - 2, z + 0.4],
    [RIGHT + 3.2, SILL - 2, z + 0.4],
  ]
  tube(mesh, sill, 1.1, 6)
}
