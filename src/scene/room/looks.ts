import type { Plan } from './plan'

/**
 * The light of the room in numbers, by day and in the evening. They were measured in
 * two pictures of the same room that were worked out with real light. 1 is as much as
 * shows a surface in just its own colour, which by day is in the middle of the board.
 */
type Look = {
  /** Where on the wall the lamp points, from the right side of the bookcase and over
   * the floor, how far from there its light reaches, and what it gives the wall there. */
  aim: number[]
  reach: number
  lamp: number[]
  /** For all that the bookcase is longer than on a phone, how much further to the left
   * it points and how much further it reaches. Without that the far end would be in the
   * dark. */
  longer: { aim: number; reach: number }
  /** The soft light that comes in from the room at the foot of the wall, how much more
   * of it there is for every 1000 up, and how much more on what faces up. */
  sky: number[]
  higher: number
  above: number[]
  /** What the floor throws back, on what is right over it. */
  floor: number[]
  /** How much of what comes from above something keeps off, right under it. */
  shut: number
  /** The sun through the panes of a window, and the fairy lights on the bookcase. */
  sun: number[]
  glow: number[]
  /** How much of the light shows on the board, which has to be easy to read. */
  lively: number
}

const LOOKS: Record<'light' | 'dark', Look> = {
  light: {
    ...{ aim: [979, 859], reach: 6720, lamp: [0.543, 0.537, 0.537] },
    longer: { aim: 0, reach: 3 },
    // A little more blue than was measured, or paint of this colour looks olive in the shade.
    ...{ sky: [0.282, 0.297, 0.356], higher: 0.148 },
    ...{ above: [1.13, 0.99, 0.77], floor: [0.279, 0.169, 0.093] },
    ...{ shut: 1.1, sun: [0.22, 0.2, 0.165], glow: [0.04, 0.024, 0.011] },
    lively: 0.3,
  },
  dark: {
    ...{ aim: [-805, 1861], reach: 2745, lamp: [1.05, 0.857, 0.625] },
    longer: { aim: 0.77, reach: 1.6 },
    ...{ sky: [0.276, 0.261, 0.254], higher: 0.048 },
    ...{ above: [-0.11, -0.08, -0.02], floor: [0.032, 0.02, 0.012] },
    ...{ shut: 1.3, sun: [0, 0, 0], glow: [0.5, 0.29, 0.135] },
    lively: 0.8,
  },
}
export const lookIn = ({ isDark }: Plan) => LOOKS[isDark ? 'dark' : 'light']
