import { Mesh, type Point } from '../../geometry'
import { GLOW } from '../../kinds'
import type { Part } from '../shapes'

/** The soft shine around a light, facing the reader. For one who goes past, it turns about
 * whatever it is so far `before`, see `toReader`. */
export function glow(mesh: Mesh, [x, y, z]: Point, size: number, before = 0) {
  mesh.grid(1, 1, (u, v) => {
    const [across, up] = [u * 2 - 1, v * 2 - 1]
    const off = across * size
    return [[x + off, y + up * size, z], [off, 0, before], across, up]
  })
}

type Lights = { size: number; heart?: number; before?: number }
/** Small lights with a glow of this size around each. `heart` is how much of that
 * is the light itself, and nothing makes it a glow alone. */
export function lights(
  spots: Point[],
  { size, heart = 0.12, before }: Lights,
): Part {
  const mesh = new Mesh()
  for (const spot of spots) glow(mesh, spot, size, before)
  return { mesh, kind: GLOW, colour: '#ffb45a', grainScale: heart }
}
