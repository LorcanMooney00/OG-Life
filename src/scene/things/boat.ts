import { Mesh } from '../geometry'
import { BRASS, BRICK, PLAIN, WOOD } from '../kinds'
import { cradle } from './boat/cradle'
import { cabin, deck, lights, rims, roof } from './boat/deck'
import { fittings } from './boat/fittings'
import { gilding, paint, planks, rail, STRIPE, WATER } from './boat/hull'
import { stemwood, underwater } from './boat/keel'
import { hoops, jib, mainsail, pennant, stays } from './boat/rigging'
import { sail } from './boat/sail'
import { spars } from './boat/spars'
import { add, type Part } from './shapes'

/** A model of an old sailing boat, in its cradle. */
export function boat(): Part[] {
  const varnished = new Mesh()
  for (const draw of [planks, rail, stemwood, cabin, spars]) draw(varnished)
  const painted = new Mesh()
  paint(painted, STRIPE, WATER, 'cream')
  paint(painted, WATER, 0, 1)
  underwater(painted)
  gilding(painted)
  lights(painted)
  pennant(painted)
  add(painted, deck, { tone: 'wood0' })
  add(painted, roof, { tone: 'cream' })
  add(painted, hoops, { tone: 'wood0' })
  add(painted, stays, { tone: 'twine' })
  const cloth = new Mesh()
  sail(cloth, mainsail)
  sail(cloth, jib)
  const brass = new Mesh()
  rims(brass)
  fittings(brass)
  const walnut = new Mesh()
  cradle(walnut)
  return [
    { mesh: varnished, kind: WOOD, art: 'wood', grainScale: 1.3 },
    { mesh: painted, kind: BRICK, art: 'tones' },
    { mesh: cloth, kind: PLAIN, colour: '#d9cdb6', grainScale: 0.3 },
    { mesh: brass, kind: BRASS, colour: '#a8927a' },
    {
      ...{ mesh: walnut, kind: WOOD, art: 'wood', colour: '#6b3c1c' },
      grainScale: 1.5,
    },
  ]
}
