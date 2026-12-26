import { spotOf } from '../../bricks/palette'
import { mix } from '../../easing'
import { Mesh, place, STRIDE, type Point } from '../../geometry'
import { BRICK } from '../../kinds'
import type { Part } from '../shapes'
import { plate } from './advent/plate'
import { ring } from './advent/ring'
import { onRing } from './advent/round'
import { berry } from './berry'
import { fireOn, fires } from './fires'
import { cone } from './lantern/cone'
import { firelit } from './lantern/flame'
import { candle } from './wax'

/** How far round from the front each candle stands, how high its wax still is, and where some
 * of that has run down. All four are in sight, one beside another. */
const candles: { turn: number; high: number; runs?: [number, number][] }[] = [
  { turn: 30, high: 60 },
  { turn: 120, high: 85, runs: [[-0.2, 20]] },
  {
    ...{ turn: 210, high: 100 },
    runs: [
      [0.7, 26],
      [0.1, 13],
    ],
  },
  { turn: 300, high: 73, runs: [[0.4, 17]] },
]
/** Half as thick as they are, and where they begin, deep in the fir. */
const THICK = 17.4
const LOW = 27
const feet = candles.map(({ turn }): Point => {
  const [x, , z] = onRing(turn, 180, 0.3)
  return [x, LOW, z]
})
const tops = feet.map(([x, , z], i): Point => [x, candles[i].high, z])
/** Deep ruby from the flame down, and hot where it has melted. */
const HOT = mix(spotOf('berry', 'ruby'), spotOf('wax0', 'ruby'), 0.25)
const RUBY = [HOT, spotOf(2, 'ruby'), spotOf(0, 'ruby')]

/** Where the berries are: how far round, and how far up from the side. */
const berries = [
  [-15, 62],
  [-20, 36],
  [-10, 34],
  [66, 60],
  [72, 36],
  [62, 34],
  [-73, 40],
  [-68, 12],
]

/** A ring of fir on a plate, with four thick candles that are burning. */
export function advent(): Part[] {
  const tones = new Mesh()
  const lights = tops.map(fireOn)
  ring(tones, { feet, thick: THICK, flames: lights })
  cone(tones, place(onRing(6, 74, 0.8), 34, 0, -18, 52))
  const start = tones.data.length
  for (const [turn, lean] of berries)
    berry(tones, onRing(turn, lean, 1.45), 4.4)
  const wax = tones.data.length
  candles.forEach(({ high, runs }, i) =>
    candle(tones, {
      ...{ at: feet[i], high: high - LOW, runs, wide: [THICK + 0.6, THICK] },
      ...{ tones: RUBY, deep: 50, glow: 1.6, low: 0.5 },
      isThick: true,
    }),
  )
  for (const at of lights)
    firelit(tones, at, { bright: 1.5, near: 40, wrap: 0.4, start })
  // It gets dark where they go into the fir.
  for (let i = wax; i < tones.data.length; i += STRIDE)
    tones.data[i + 8] *= Math.min(1, 0.3 + (tones.data[i + 1] - LOW) / 24)
  return [
    plate(lights),
    { mesh: tones, kind: BRICK, art: 'tones' },
    ...fires(tops, { wall: -187, onWall: 0.2, onShelf: 0.7, thick: THICK }),
  ]
}
