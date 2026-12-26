import type { Brush } from './brush'
import { HORIZON, SUN } from './sky'
import { strokes } from './strokes'

/** Two headlands, the nearer one darker, with the last of the light on its slope. What goes
 * out of the picture goes on for a while, or the brush would run dry before its edge. */
const hills = `
  14 #a088a6 .2  -20,222 60,217 128,225
  20 #9784a8 .2  252,224 340,210 430,203 620,206
  22 #646a98 .1  330,228 396,202 450,186 620,170
  26 #555e8b .1  344,230 430,208 620,186
  28 #47517b .1  352,234 450,222 620,208
  6 #d9958c .7  352,214 380,201 404,194
  7 #e2a08c .7  392,198 420,187 452,182
  6 #ab839d .8  446,199 486,190 530,186
  7 #6d79a0 .8  420,214 470,206 520,205
`
/** The paints of the water, from far away to near. */
const waters = [
  ...['#8b9abd', '#6f8ab6', '#5a7fae'],
  ...['#48719f', '#3f6895', '#44699a'],
]
const lights = ['#ffeab4', '#fdd08e', '#f8b07c']

/** The sea with the hills behind it. */
export function sea(brush: Brush) {
  strokes(brush, hills)
  for (let row = 0; row < 7; row++)
    for (let i = 0; i < 5; i++) {
      const t = row / 6
      const x = -50 + i * 120 + brush.about(34)
      const y = HORIZON + 6 + 100 * t + brush.about(3)
      // From there on it is all beach.
      if (y > 340 - x * 0.2) continue
      const which = Math.round(t * 5 + brush.about(1))
      brush.stroke({
        line: [
          [x, y],
          [x + 70, y - 2 + brush.about(2)],
          [x + 150 + brush.about(30), y + brush.about(2)],
        ],
        wide: 13 + 7 * t,
        paint: waters[Math.max(0, Math.min(5, which))],
        dry: 0.4,
      })
    }
  // The way of the light over the water, wider and more broken the nearer it comes.
  for (let i = 0; i < 15; i++) {
    const t = i / 14
    const long = 24 + 44 * t * brush.chance() + 12 * brush.chance()
    const x = SUN + brush.about(6 + 24 * t) - long / 2
    const y = HORIZON + 5 + 62 * t
    brush.stroke({
      line: [
        [x, y],
        [x + long, y + brush.about(2)],
      ],
      wide: 5 + 2.5 * t,
      paint: brush.one(lights),
      dry: 0.5,
    })
  }
}
