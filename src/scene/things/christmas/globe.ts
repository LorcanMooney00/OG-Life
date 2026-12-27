import type { Point } from '../../geometry'
import { BRICK, GLASS, SNOW } from '../../kinds'
import type { Part } from '../shapes'
import { inside, outside, snowBehind, TURN } from './globe/cabin'
import { globeArt } from './globe/colours'
import { flakes } from './globe/flakes'
import { flicker } from './globe/flicker'
import { foot, TOP } from './globe/foot'
import { glass, HELD, night } from './globe/glass'
import { glows, shine } from './globe/glows'
import { plaque } from './globe/plaque'

/** The middle of the glass, above the shelf. */
export const MIDDLE: Point = [0, TOP - HELD, 0]

const lit = { kind: BRICK, art: globeArt } as const

/** The snow in it, with its firs and the cabin from outside. By itself, so that
 * not all of it has to be made at once. */
export const winter = (): Part[] => [{ mesh: outside(MIDDLE), ...lit }]

/** Its back, which nobody sees who stands before the shelves. */
export const behind = (): Part[] => [
  foot(true),
  { mesh: snowBehind(MIDDLE), ...lit },
]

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
    glows(MIDDLE, TURN),
    { mesh: glass(MIDDLE), ...cold },
    { mesh: flicker(flakes(1200)), kind: SNOW, snowsAt: MIDDLE },
  ]
}
