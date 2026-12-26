import type { Mesh, Point } from '../../../geometry'

/** A little heart of paint that faces the reader. */
export function heart(mesh: Mesh, [x, y, z]: Point, size: number) {
  mesh.grid(28, 1, (u, v) => {
    const a = u * Math.PI * 2
    const across = Math.sin(a) ** 3
    const up =
      0.8 * Math.cos(a) -
      0.31 * Math.cos(2 * a) -
      0.12 * Math.cos(3 * a) -
      0.06 * Math.cos(4 * a)
    const spot: Point = [
      x + size * v * across,
      y + size * v * up,
      z + 0.5 - 0.5 * v,
    ]
    return [spot, [0.3 * v * across, 0.3 * v * up, 1], 0, 0]
  })
}
