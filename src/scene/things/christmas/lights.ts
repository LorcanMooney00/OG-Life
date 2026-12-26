import { Mesh, type Point } from '../../geometry'
import { GLOW } from '../../shaders'
import type { Part } from '../shapes'

/** The soft shine around a light, facing the reader. */
export function glow(mesh: Mesh, [x, y, z]: Point, size: number) {
  mesh.grid(1, 1, (u, v) => {
    const [across, up] = [u * 2 - 1, v * 2 - 1]
    return [[x + across * size, y + up * size, z], [0, 0, 1], across, up]
  })
}

/** Small lights with a glow of this size around each. `heart` is how much of that
 * is the light itself, and nothing makes it a glow alone. */
export function lights(
  spots: Point[],
  { size, heart = 0.12 }: { size: number; heart?: number },
): Part {
  const mesh = new Mesh()
  for (const spot of spots) glow(mesh, spot, size)
  return { mesh, kind: GLOW, colour: '#ffb45a', grainScale: heart }
}
