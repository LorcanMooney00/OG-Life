import { Mesh } from '../../geometry'
import { GLOW } from '../../kinds'
import type { Part } from '../shapes'
import { belly } from './pot'

/** Where on the belly it is: how far round from the front, and how high. */
const [ROUND, HIGH] = [-46, 57]
/** From its middle to its edge, both ways, and how far it is cut in two. */
const [WIDE, TALL, BAR] = [9, 9, 9.4]

/** The window of the room in the glaze of the pot. It is soft, as that is not as smooth as
 * glass, and high on the side of the lamp. It goes round the pot with the reader. */
export function shine(): Part {
  const mesh = new Mesh()
  const rows = belly.filter(([, high]) => Math.abs(high - HIGH) < TALL + 1)
  const last = rows.length - 1
  for (const way of [-1, 1])
    mesh.grid(8, last, (u, v) => {
      const [wide, high] = rows[Math.round(v * last)]
      const [s, t] = [u * 2 - 1, (high - HIGH) / TALL]
      const a = ((ROUND + way * BAR + s * WIDE) * Math.PI) / 180
      // Square rather than round, and as bright almost up to its edges.
      const far = (s ** 4 + t ** 4) ** 0.25
      const less = far ** 1.2
      const [x, z] = [Math.sin(a) * (wide + 0.4), Math.cos(a) * (wide + 0.4)]
      return [[x, high, z], [x, 0, z], s * less, t * less]
    })
  return { mesh, kind: GLOW, colour: '#8d8874', grainScale: 0 }
}
