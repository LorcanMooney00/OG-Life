import { Mesh, type Point } from '../../geometry'
import { GLOW } from '../../shaders'
import type { Part } from '../shapes'

/** Small lights with a glow of this size around each. `heart` is how much of that
 * is the light itself, and nothing makes it a glow alone. */
export function lights(
  spots: Point[],
  {
    size,
    heart = 0.12,
    colour = '#ffb45a',
  }: {
    size: number
    heart?: number
    colour?: string
  },
): Part {
  const mesh = new Mesh()
  for (const [x, y, z] of spots)
    mesh.grid(1, 1, (u, v) => {
      const [across, up] = [u * 2 - 1, v * 2 - 1]
      return [[x + across * size, y + up * size, z], [0, 0, 1], across, up]
    })
  return { mesh, kind: GLOW, colour, grainScale: heart }
}
