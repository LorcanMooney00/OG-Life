import { Mesh } from '../../geometry'
import { PLAIN } from '../../shaders'
import type { Part } from '../shapes'

/** A lantern with a candle in it. */
export function lantern(): Part[] {
  const mesh = new Mesh().box([-50, 0, -30], [50, 100, 30], 3, 760)
  return [{ mesh, kind: PLAIN, colour: '#777777', grainScale: 0 }]
}
