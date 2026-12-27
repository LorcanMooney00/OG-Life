import type { Plan } from './plan'

/**
 * The light of the room in numbers, by day and in the evening. They were measured in
 * two pictures of the same room that were worked out with real light. 1 is as much as
 * shows a surface in just its own colour, which by day is in the middle of the board.
 */
type Look = {
  /** Where the lamp is: so far from either wall, and over the floor. Where it points at,
   * from the corner and over the floor, how far from there its light reaches, how much of
   * it there is beyond that, and what it gives the wall where it points. */
  from: number[]
  aim: number[]
  reach: number
  beyond: number
  lamp: number[]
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
  /** How much more of the lamp there is in the middle of its pool on the floor, and how
   * much of it shines in the satin paint. */
  pool: number
  satin: number
  /** How much of the light shows on the board, which has to be easy to read. */
  lively: number
}

const LOOKS: Record<'light' | 'dark', Look> = {
  light: {
    ...{ from: [4600, 4000], aim: [1300, 1000], reach: 6720, beyond: 0 },
    lamp: [0.6, 0.594, 0.592],
    // A little more blue than was measured, or paint of this colour looks olive in the shade.
    ...{ sky: [0.282, 0.297, 0.356], higher: 0.148 },
    ...{ above: [1.13, 0.99, 0.77], floor: [0.279, 0.169, 0.093] },
    ...{ shut: 1.1, sun: [0.22, 0.2, 0.165], glow: [0.04, 0.024, 0.011] },
    ...{ pool: 0, satin: 0, lively: 0.3 },
  },
  dark: {
    ...{ from: [1800, 2050], aim: [1200, 1600], reach: 1900, beyond: 0.33 },
    lamp: [1.68, 1.12, 0.68],
    ...{ sky: [0.16, 0.122, 0.096], higher: 0.048 },
    ...{ above: [-0.11, -0.08, -0.02], floor: [0.05, 0.03, 0.016] },
    ...{ shut: 1.3, sun: [0, 0, 0], glow: [1.15, 0.58, 0.21] },
    ...{ pool: 0.8, satin: 1.6, lively: 0.8 },
  },
}
export const lookIn = ({ isDark }: Plan) => LOOKS[isDark ? 'dark' : 'light']
