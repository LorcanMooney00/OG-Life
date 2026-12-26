import type { Mesh, Point } from '../../geometry'
import { add } from '../shapes'

/** A berry with the dark little star at its end. `lit` is how much light gets to
 * it. Its back is never seen, so there is none. */
export function berry(mesh: Mesh, at: Point, radius: number, lit = 1) {
  const dome = (m: Mesh) =>
    m.grid(7, 3, (u, v) => {
      const [a, b] = [u * Math.PI * 2, v * 1.85]
      const out = Math.sin(b)
      const n: Point = [out * Math.cos(a), out * Math.sin(a), Math.cos(b)]
      // Hardly any light comes from below, which makes it round.
      const open = lit * (0.4 + 0.6 * Math.max(0, 0.45 + 0.55 * n[1]))
      return [at.map((c, axis) => c + n[axis] * radius) as Point, n, 0, 0, open]
    })
  add(mesh, dome, { tone: 'berry' })
  const [x, y, z] = [0.3, -0.35, 0.95].map((n, a) => at[a] + n * radius)
  const dot = 0.24 * radius
  const star = (m: Mesh) =>
    m.grid(1, 1, (u, v) => {
      const spot: Point = [x + (u + v - 1) * dot, y + (v - u) * dot, z]
      return [spot, [0, 0, 1], 0, 0, 0.5]
    })
  add(mesh, star, { tone: 'bark0' })
}
