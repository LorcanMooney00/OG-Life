import { Mesh, place, STRIDE } from '../geometry'
import { BRASS } from '../kinds'
import { body } from './can/body'
import { fittings } from './can/fittings'
import { add, type Part } from './shapes'

/** How it is turned: so that the lamp shines along all of its spout. */
const TURNED = place([0, 0, 0], 1, 32)

/** A slender watering can for indoors, of old brass. */
export function wateringCan(): Part[] {
  const brass = add(new Mesh(), body, { to: TURNED })
  const { data } = brass
  // As far apart as they are on the lathe, the lines of its polish would be too wide.
  for (let i = 0; i < data.length; i += STRIDE) data[i + 7] *= 2.6
  add(brass, fittings, { to: TURNED })
  aged(brass)
  return [{ mesh: brass, kind: BRASS, colour: '#ab9c70', grainScale: 0.68 }]
}

/** Beaten by hand, and darker wherever nobody rubs it. */
function aged({ data }: Mesh) {
  for (let i = 0; i < data.length; i += STRIDE) {
    const x = data[i]
    const y = data[i + 1]
    const z = data[i + 2]
    const facing = Math.max(
      0,
      0.16 * data[i + 3] + 0.25 * data[i + 4] + 0.95 * data[i + 5],
    )
    const low = Math.min(1, y / 16)
    data[i + 8] *= (0.1 + 1.1 * facing ** 2) * (0.5 + 0.5 * low)
    data[i + 3] += 0.03 * Math.sin(y * 0.17 + x * 0.09)
    data[i + 4] += 0.03 * Math.sin(x * 0.15 - y * 0.11 + z * 0.08)
  }
}
