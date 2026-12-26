import type { Brush } from './brush'
import type { Spot } from './path'

/** How far down the water ends there, which bends away to the foot of the hill. */
const shoreAt = (x: number) =>
  246 + 92 * Math.max(0, 1 - x / 540) ** 1.7 + 5 * Math.sin(x / 60)
/** A line along it, so much further down. */
const shore = (down: number, from = -80, to = 640): Spot[] =>
  Array.from({ length: 7 }, (_, i) => {
    const x = from + ((to - from) * i) / 6
    // What is far away is closer together.
    return [x, shoreAt(x) + down * (1 - 0.6 * (x / 540))]
  })

/** From the dry sand in front to the wet sand that holds the sky. */
const bands: [down: number, wide: number, paint: string, dry: number][] = [
  [96, 44, '#b98553', 0],
  [62, 38, '#d6a06b', 0],
  [38, 30, '#dfab7a', 0],
  [15, 20, '#c4929a', 0],
  [12, 9, '#f0b99a', 0.8],
]
/** The foam comes in here and there. */
const foam: [from: number, to: number, down: number, wide: number][] = [
  [-30, 104, 3, 7],
  [70, 190, -3, 5.5],
  [168, 286, 2, 6],
  [262, 372, -1, 4.6],
  [356, 470, 2, 4],
  [450, 580, 0, 3.4],
  [-20, 66, -17, 4],
  [104, 168, -16, 3.4],
  [300, 352, -11, 3],
]
const sands = ['#e8bd8a', '#d9a672', '#c8925e', '#efcc9c', '#cf9a72']

export function beach(brush: Brush) {
  brush.wash([...shore(6), [640, 400], [-80, 400]], '#c9935f')
  for (const [down, wide, paint, dry] of bands)
    brush.stroke({ line: shore(down), wide, paint, dry })
  for (const [from, to, down, wide] of foam)
    brush.stroke({
      line: shore(down, from, to).map(([x, y]) => [x, y + brush.about(1.6)]),
      wide,
      paint: '#f6e3d2',
      dry: 0.9,
    })
  for (let i = 0; i < 16; i++) {
    const x = -30 + 330 * brush.chance()
    const y = 372 - 0.2 * x + brush.about(24)
    const long = 60 + 80 * brush.chance()
    brush.stroke({
      line: [
        [x, y],
        [x + long / 2, y - long * 0.14],
        [x + long, y - long * 0.22],
      ],
      wide: 9 + 9 * brush.chance(),
      paint: sands[i % sands.length],
      dry: 0.7,
    })
  }
}
