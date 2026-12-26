import { spotOf, type Tone } from '../../bricks/palette'
import { mix } from '../../easing'
import { STRIDE, type Mesh, type Point } from '../../geometry'
import { add, curve, tube } from '../shapes'
import { turned, type Outline } from './candlesticks/turned'

type Candle = {
  /** The middle of its foot. */
  at: Point
  high: number
  /** Half as thick as it is, at its foot and at its top. */
  wide: [foot: number, top: number]
  /** Where wax has run down it: which way from the front that is, and how far. */
  runs?: [turn: number, long: number][]
  /** Its colour right at the flame, and `deep` below that. */
  tones: [near: Tone, far: Tone]
  deep: number
  /** How much of the light of its flame comes out of the wax again up there. */
  glow: number
}

/** A drop that has set, around the end of a run. */
const DROP: Outline = [
  [0.3, -2.4],
  [1.6, -1.6],
  [2.2, 0],
  [1.8, 2.2],
  [1.1, 4.4],
]

/** A candle that has burnt for a while, with a hollow top, and its wick. */
export function candle(
  mesh: Mesh,
  { at, high, wide: [foot, top], runs = [], tones, deep, glow }: Candle,
) {
  const start = mesh.data.length
  const [x, y, z] = at
  const side = Array.from({ length: 6 }, (_, i): [number, number] => {
    const t = i / 5
    return [mix(foot, top, t) - 0.03 * top * Math.sin(i * 2.4), t * (high - 2)]
  })
  const hollow: Outline = [
    [top * 0.96, high - 0.6],
    [top * 0.84, high],
    [top * 0.72, high - 0.8],
    [top * 0.5, high - 2.2],
    [0, high - 2.6],
  ]
  turned(mesh, [...side, ...hollow], at, 16)
  for (const [turn, long] of runs) {
    const spot = (down: number, out: number): Point => {
      const far = mix(top, foot, down / high) + out
      const [s, c] = [Math.sin(turn), Math.cos(turn)]
      return [x + far * s, y + high - down, z + far * c]
    }
    const line = [
      spot(0.6, -1.4),
      spot(2.4, 0),
      spot(long * 0.55, 0.1),
      spot(long, 0.2),
    ]
    tube(mesh, curve(line, 4), 1.4, 5)
    turned(mesh, DROP, spot(long, 0.1), 7)
  }
  // The flame shines into the wax, less and less further down.
  const [near, far] = tones.map((tone) => spotOf(tone, 'emerald'))
  const { data } = mesh
  for (let i = start; i < data.length; i += STRIDE) {
    const below = Math.max(0, y + high - data[i + 1])
    const down = Math.min(1, below / deep) ** 0.8
    data[i + 6] = mix(near, far, down)
    data[i + 7] = 0.5
    data[i + 8] = 1 - 0.3 * down + glow * Math.exp(-below / 13)
  }
  const wick = curve(
    [
      [x, y + high - 3, z],
      [x + 0.4, y + high + 3, z],
      [x + 1.6, y + high + 7, z],
    ],
    3,
  )
  add(mesh, (m) => tube(m, wick, 0.8, 5), { tone: 'hide0' })
}
