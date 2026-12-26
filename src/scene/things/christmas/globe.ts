import type { Point } from '../../geometry'
import { BRICK, GLASS, SNOW } from '../../shaders'
import type { Part } from '../shapes'
import { cabin, TURN } from './globe/cabin'
import { flakes } from './globe/flakes'
import { flicker } from './globe/flicker'
import { foot, TOP } from './globe/foot'
import { glass, HELD, night } from './globe/glass'
import { glows } from './globe/glows'
import { plaque } from './globe/plaque'

/** The middle of the glass, above the shelf. */
export const MIDDLE: Point = [0, TOP - HELD, 0]

/** A snow globe with a cabin in it, where a fire burns. */
export function globe(): Part[] {
  const cold = { kind: GLASS, grainScale: 0 }
  return [
    foot(),
    plaque(91.4, [15.6, 28.6], 0),
    { mesh: cabin(MIDDLE), kind: BRICK, art: 'globe' },
    { mesh: night(MIDDLE), ...cold },
    glows(MIDDLE, TURN),
    { mesh: glass(MIDDLE), ...cold },
    { mesh: flicker(flakes(1100)), kind: SNOW, snowsAt: MIDDLE },
  ]
}
