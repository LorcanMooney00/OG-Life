import type { Point } from '../geometry'
import { tone } from './paint'

// Burgundy over walnut, by day and in the evening. `--paint` in room.css is what the wall
// comes to at the head of the page, and the pictures that are there before the scene have to
// be made anew after any change, see test/room/still/make.ts.

/** The plaster over the rail. */
export const WALL = tone('#561b24', '#45192a')
/** White. The lamp is so warm that only a cold white looks like one in the evening. */
export const CEILING = tone('#f1ece2', '#bfcee2')
/** The panelling under it, and the cornice: how the walnut of the bookcase is stained for
 * them, and what that looks like from further away. */
export const STAIN: Point = [0.82, 0.72, 0.66]
export const PANELS = tone('#643b24', '#643b24')
