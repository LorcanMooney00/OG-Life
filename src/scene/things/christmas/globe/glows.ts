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
      { at: [0, 100, -110], size: [190, 170], bright: 0.35 },
      { at: [0, 0.8, 60], size: [150, 80], bright: 0.4, form: 'lying' },
      { at: at(FIRE, 8), size: [44, 36], bright: 0.75 },
      { at: at(FIRE, 9), size: [17, 15], bright: 0.9 },
      { at: at(LAMP, 8), size: [15, 13], bright: 0.7 },
      { at: at(PANE, 6), size: [14, 14], bright: 0.5 },
      { at: at([0, -14, 24]), size: [62, 46], bright: 0.22 },
    ],
    '#d9691c',
  )
}
