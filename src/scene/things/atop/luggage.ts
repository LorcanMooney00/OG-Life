import { Mesh, place } from '../../geometry'
import { BRASS, BRICK, PLAIN } from '../../shaders'
import { add, type Part } from '../shapes'
import { body, corner, HIGH } from './case'
import { hatbox, label, writing } from './hatbox'
import { buckle, strap } from './straps'

/** Where the straps are, from the middle of the case. */
const STRAPS = [-98, 98]
/** The hat box stands on the case, a little to the left. */
const onCase = place([-22, HIGH, -4], 1, -14)

/** An old leather case, with a hat box on it. */
export function luggage(): Part[] {
  const trim = new Mesh()
  const brass = new Mesh()
  for (const x of STRAPS) {
    add(trim, (m) => strap(m, x), { tone: 'bark3' })
    buckle(brass, x)
  }
  for (const way of [-1, 1] as const)
    add(trim, (m) => corner(m, way), { tone: 'bark3' })
  add(trim, label, { tone: 'twine', to: onCase })
  add(trim, writing, { tone: 'bark2', to: onCase })
  const cloth = add(new Mesh(), hatbox, { to: onCase })
  return [
    { mesh: body(new Mesh()), kind: PLAIN, colour: '#7a5838', grainScale: 0.5 },
    { mesh: cloth, kind: PLAIN, colour: '#5d5f42' },
    { mesh: trim, kind: BRICK, art: 'tones', colour: '#cdc2ae' },
    { mesh: brass, kind: BRASS, colour: '#a8936f' },
  ]
}
