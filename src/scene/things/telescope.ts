import { Mesh } from '../geometry'
import { BRASS, BRICK, GLASS, PLAIN, WOOD } from '../kinds'
import type { Part } from './shapes'
import { fork } from './telescope/fork'
import { head, plates } from './telescope/head'
import { hood, inside, lens } from './telescope/hood'
import { fittings, legs } from './telescope/legs'
import { shine } from './telescope/shine'
import { hide, tubes } from './telescope/tube'

/** An old brass telescope on its tripod. */
export function telescope(): Part[] {
  const brass = new Mesh()
  for (const draw of [tubes, hood, fork, plates, fittings]) draw(brass)
  shine(brass, { streak: 2, narrow: 26 })
  const walnut = new Mesh()
  for (const draw of [legs, head]) draw(walnut)
  const leather = new Mesh()
  hide(leather)
  shine(leather, { streak: 1, narrow: 8 })
  const dark = new Mesh()
  inside(dark)
  const glass = new Mesh()
  lens(glass)
  return [
    { mesh: brass, kind: BRASS, colour: '#b39a76', grainScale: 0.6 },
    {
      ...{ mesh: walnut, kind: WOOD, art: 'wood', colour: '#94603a' },
      grainScale: 1.5,
    },
    { mesh: leather, kind: PLAIN, colour: '#2c211c' },
    { mesh: dark, kind: BRICK, art: 'tones' },
    { mesh: glass, kind: GLASS, grainScale: 0 },
  ]
}
