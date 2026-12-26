import { apply, place, type Point } from '../../../geometry'
import { halos } from '../lantern/flame'
import { FIRE } from './hearth'
import { PANE } from './loft'
import { LAMP } from './room'

/** The shine in the air around the lights in the cabin, and what of it reaches
 * the wall and the shelf. */
export function glows(middle: Point, turn: number) {
  const to = place(middle, 1, turn)
  const at = ([x, y, z]: Point, near = 0): Point => {
    const spot = apply(to, [x, y, z])
    return [spot[0], spot[1], spot[2] + near]
  }
  return halos(
    [
      { at: [-112, 70, -110], size: [90, 120], bright: 0.4 },
      { at: [112, 70, -110], size: [90, 120], bright: 0.4 },
      { at: [0, 0.8, 112], size: [175, 62], bright: 0.4, form: 'lying' },
      { at: at(FIRE, 8), size: [54, 42], bright: 0.85 },
      { at: at(FIRE, 9), size: [18, 16], bright: 0.8 },
      { at: at(LAMP, 8), size: [34, 30], bright: 0.6 },
      { at: at(PANE, 6), size: [24, 22], bright: 0.55 },
      { at: at([2, -16, 26]), size: [58, 40], bright: 0.36 },
    ],
    '#d9691c',
  )
}
