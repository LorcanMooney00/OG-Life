import { place, type Mesh } from '../../../geometry'
import { add } from '../../shapes'
import { bow } from '../bow'
import { rim, type Slice } from './limb'

/** Half as wide as the ribbon is, and how far it stands off the wood. */
const [HALF, OFF] = [2.4, 0.7]
/** How large each loop of its bow is. */
const SIZE = 12.5

/** A ruby ribbon around its neck, tied in a bow at the front. */
export function ribbon(mesh: Mesh, neck: Slice) {
  const band = (m: Mesh) =>
    m.grid(20, 2, (u, v) => {
      const s = v * 2 - 1
      const out = OFF * (1 - 0.7 * s * s)
      const { spot, facing } = rim(neck, u * Math.PI * 2, out, s * HALF)
      return [spot, facing, 0, 0, 1 - 0.4 * s * s]
    })
  add(mesh, band, { tone: 'ruby' })
  const { spot } = rim(neck, -0.8, OFF)
  bow(mesh, place(spot, SIZE, -34, 0, 0), {
    ...{ tones: ['ruby', 'garnet'], wide: 2.5 / SIZE, edge: 0.2 },
  })
}
