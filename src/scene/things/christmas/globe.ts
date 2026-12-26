import type { Point } from '../../geometry'
import { BRICK, GLASS, GLOW } from '../../shaders'
import type { Part } from '../shapes'
import { cabin, TURN } from './globe/cabin'
import { flakes } from './globe/flakes'
import { foot, TOP } from './globe/foot'
import { glass, HELD, night } from './globe/glass'
import { glows } from './globe/glows'
import { plaque } from './globe/plaque'

/** The middle of the glass, above the shelf. */
const MIDDLE: Point = [0, TOP - HELD, 0]

/** A snow globe with a cabin in it, where a fire burns. */
export function globe(): Part[] {
  const cold = { kind: GLASS, grainScale: 0 }
  return [
    foot(),
    plaque(91.4, [15.6, 28.6], 0),
    { mesh: cabin(MIDDLE), kind: BRICK, art: 'globe', isLit: true },
    { mesh: night(MIDDLE), ...cold },
    { ...glows(MIDDLE, TURN), isLit: true },
    { mesh: glass(MIDDLE), ...cold },
    {
      ...{ mesh: flakes(1000), kind: GLOW, colour: '#bcd4ff', grainScale: 1 },
      snow: MIDDLE,
    },
  ]
}
