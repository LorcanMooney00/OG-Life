import type { Point } from '../../geometry'
import { BRICK, GLASS, GLOW } from '../../shaders'
import type { Part } from '../shapes'
import { inside, outside, TURN } from './globe/cabin'
import { flakes } from './globe/flakes'
import { foot, TOP } from './globe/foot'
import { glass, HELD, night } from './globe/glass'
import { glows, shine } from './globe/glows'
import { plaque } from './globe/plaque'

/** The middle of the glass, above the shelf. */
const MIDDLE: Point = [0, TOP - HELD, 0]

const lit = { kind: BRICK, art: 'globe', isLit: true } as const

/** The snow in it, with its firs and the cabin from outside. By itself, so that
 * not all of it has to be made at once. */
export const winter = (): Part[] => [{ mesh: outside(MIDDLE), ...lit }]

/** What it lights around it. That is in the picture sooner than the globe is, and
 * it is drawn first, so that the night in the glass covers it. */
export const around = (): Part[] => [shine()]

/** A snow globe with a cabin in it, where a fire burns. */
export function globe(): Part[] {
  const cold = { kind: GLASS, grainScale: 0 }
  return [
    foot(),
    plaque(91.4, [15.6, 28.6], 0),
    { mesh: inside(MIDDLE), ...lit },
    { mesh: night(MIDDLE), ...cold },
    { ...glows(MIDDLE, TURN), isLit: true },
    { mesh: glass(MIDDLE), ...cold },
    {
      ...{ mesh: flakes(1000), kind: GLOW, colour: '#bcd4ff', grainScale: 1 },
      snow: MIDDLE,
    },
  ]
}
