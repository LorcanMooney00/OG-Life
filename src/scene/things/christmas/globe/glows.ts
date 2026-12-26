import { apply, place, type Point } from '../../../geometry'
import { halos } from '../lantern/flame'
import { FIRE } from './hearth'
import { PANE } from './loft'
import { LAMP } from './room'

const WARM = '#d9691c'

/** The shine in the air around the lights in the cabin. */
export function glows(middle: Point, turn: number) {
  const to = place(middle, 1, turn)
  const at = ([x, y, z]: Point, near = 0): Point => {
    const spot = apply(to, [x, y, z])
    return [spot[0], spot[1], spot[2] + near]
  }
  return halos(
    [
      { at: at(FIRE, 8), size: [54, 42], bright: 0.85 },
      { at: at(FIRE, 9), size: [18, 16], bright: 0.8 },
      { at: at(LAMP, 8), size: [34, 30], bright: 0.6 },
      { at: at(PANE, 6), size: [24, 22], bright: 0.55 },
      { at: at([2, -16, 26]), size: [58, 40], bright: 0.36 },
    ],
    WARM,
  )
}

/** What of it reaches the wall behind the globe, and the shelf before it. */
export const shine = () =>
  halos(
    [
      { at: [0, 78, -110], size: [190, 150], bright: 0.5 },
      { at: [0, 0.8, 112], size: [170, 62], bright: 0.45, form: 'lying' },
    ],
    WARM,
  )
