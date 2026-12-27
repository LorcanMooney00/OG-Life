import { halos } from '../christmas/lantern/flame'
import type { Part } from '../shapes'

/** The lamp shines through the jar onto the shelf, and gathers in its floor. */
export const shine = (): Part =>
  halos(
    [
      { at: [9, 0.7, 40], size: [44, 17], bright: 0.75, form: 'lying' },
      { at: [16, 0.8, 38], size: [19, 7], bright: 1, form: 'lying' },
      { at: [0, 5, 30], size: [31, 6], bright: 0.5 },
    ],
    '#c98a4a',
  )
