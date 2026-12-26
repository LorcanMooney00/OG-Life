import type { Brush } from './brush'
import { strokes } from './strokes'

/** Where the sea ends, and how far to the right the sun is over it. */
export const HORIZON = 226
export const SUN = 176

/** The paints from the blue over one's head down to the light. */
const airs = [
  ...['#5668a4', '#6573ad', '#7d7fb2', '#8c83b3', '#a58cb0', '#bd93aa'],
  ...['#d099a0', '#dd9b90', '#e8a27f', '#f0ad75', '#f4b976', '#f6c17e'],
]
const ROWS = 9

export function sky(brush: Brush) {
  for (let row = 0; row < ROWS; row++)
    for (let i = 0; i < 5; i++) {
      const t = row / (ROWS - 1)
      const x = -60 + i * 120 + brush.about(38)
      const y = 4 + (HORIZON - 14) * t + brush.about(10)
      const long = 130 + 70 * brush.chance()
      const [lean, bend] = [brush.about(14) - 8, brush.about(9) - 2]
      // Never quite the paint that belongs there, so that no rows are to be seen.
      const which = Math.round(t * (airs.length - 1) + brush.about(1.3))
      brush.stroke({
        line: [
          [x, y + 7],
          [x + long / 2, y + bend + lean / 2],
          [x + long, y + lean],
        ],
        wide: 40 - 12 * t,
        paint: airs[Math.max(0, Math.min(airs.length - 1, which))],
      })
    }
  strokes(brush, light)
  brush.dab([SUN - 2, 205], 15, '#ffedc0')
  brush.dab([SUN + 1, 203], 13, '#fffbea')
  strokes(brush, clouds)
}

/** The air around the sun. */
const light = `
  22 #f8c983 .5  80,206 183,201 286,205
  18 #fad08c .5  114,192 180,187 246,191
  15 #fcdb9c .5  128,216 184,211 240,215
`
/** Dark above, and lit from below by the sun that is almost gone. */
const clouds = `
  22 #8a7399 .6  236,85 306,75 436,78
  20 #77709f .6  322,65 382,55 492,58
  18 #927a9e .6  420,87 466,77 550,80
  11 #f2a081 .6  262,102 322,92 432,95
  10 #f8bb8c .6  372,91 421,81 512,84
  15 #a47d9f .6  30,125 86,115 190,118
  8 #fcc68f .6  58,137 101,127 182,130
  12 #c98a99 .6  340,143 400,133 510,136
  8 #fdd29c .6  372,153 417,143 500,146
`
