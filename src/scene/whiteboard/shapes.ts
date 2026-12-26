import type { Spot } from '../room/outline'

/**
 * The board as one sees it cut across, in pixels of the page. For the frame that is how
 * far in from its outer edge and how far out before the enamel, and for the ledge how
 * high up from there and how far out.
 */

/** How far the frame goes on beyond the edge of the board, and how much of it covers. */
export const OUT = 6
export const IN = 18

/** The walnut: a flat top with a round shoulder, a small cove, and a low bead. Behind its
 * first spot it goes on to the wall. */
export const WALNUT: Spot[] = [
  [0, 3.2],
  [0.7, 5.2],
  [2.4, 6.8],
  [5, 7.5],
  [8.8, 7.5],
  [10.5, 6.8],
  [11.3, 5.6],
  [12.2, 4.9],
  [13.5, 4.7],
  [15.1, 5.1],
  [16.8, 5.3],
  [18.5, 4.7],
  [19.6, 3.4],
  [20, 2.3],
]

/** The thin strip of brass that holds the enamel. */
export const STRIP: Spot[] = [
  [20, 1.3],
  [20, 2.9],
  [20.8, 3.5],
  [22.6, 3.2],
  [23.7, 1.5],
  [24, 0],
]

/** The ledge, from its lower edge at the wall over its round nose to where it meets the
 * frame. `LEDGE` says the same for those who lay something on it. */
export const LEDGE_CUT: Spot[] = [
  [-26, 3],
  [-23, 5],
  [-17.4, 12],
  [-13.4, 22],
  [-11.6, 43],
  [-10.4, 47.5],
  [-8.8, 48.5],
  [-8.2, 50.4],
  [-6.6, 53],
  [-3.6, 54],
  [-0.6, 53],
  [1.2, 50.5],
  [1.4, 47.5],
  [0.4, 45],
  [-1.6, 42],
  [-1.6, 4.5],
  [0, 2],
]
