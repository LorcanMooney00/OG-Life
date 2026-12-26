import type { Mesh, Point } from '../../../geometry'

const POINTS = 5

/** A gold star with a ridge down each of its points, and what holds it. */
export function star(mesh: Mesh, [x, y, z]: Point, size: number) {
  const corner = (i: number): Point => {
    const a = (i / (POINTS * 2)) * Math.PI * 2
    const out = i % 2 ? size * 0.47 : size
    return [x + Math.sin(a) * out, y + Math.cos(a) * out, z]
  }
  const middle: Point = [x, y, z + size * 0.5]
  for (let i = 0; i < POINTS * 2; i++) {
    const [a, b] = [corner(i), corner(i + 1)]
    const [p, q] = [a, b].map((c) => c.map((n, axis) => n - middle[axis]))
    const n = [
      q[1] * p[2] - q[2] * p[1],
      q[2] * p[0] - q[0] * p[2],
      q[0] * p[1] - q[1] * p[0],
    ]
    const long = Math.hypot(...n)
    const facing = n.map((m) => m / long) as Point
    // The lamp is up on the left, so the other side of each ridge is in shade.
    const lit = 0.5 + 0.5 * (facing[1] - facing[0])
    const open = Math.max(0, Math.min(1, lit))
    for (const c of [middle, b, a]) mesh.vertex(c, facing, 0.5, 0.5, open)
  }
  const holder: [number, number][] = [
    [3, -size + 1],
    [2, -size * 0.5],
  ]
  mesh.lathe(holder, x, y, z - 2, 8)
}
