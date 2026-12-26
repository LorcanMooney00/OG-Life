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
  /** Where its colours are, from `spots`: around the wick, where it has melted, then at the
   * flame, and `deep` below that. */
  tones: number[]
  deep: number
  /** How much of the light of its flame comes out of the wax again up there, and how much of
   * any light gets to its foot. */
  glow: number
  low: number
  /** So thick, and seen from so high, that the far side of its rim shows as well. */
  isThick?: boolean
}

/** A candle that has burnt for a while, with a hollow top, and its wick. */
export function candle(mesh: Mesh, one: Candle) {
  const { at, high, runs = [], isThick } = one
  const [x, y, z] = at
  const [foot, top] = one.wide
  const round = (outline: Outline) =>
    turned(mesh, outline, at, isThick ? 26 : 16, isThick ? 2 : undefined)
  const start = mesh.data.length
  const side = Array.from({ length: 6 }, (_, i): [number, number] => {
    const t = i / 5
    return [mix(foot, top, t) - 0.03 * top * Math.sin(i * 2.4), t * (high - 2)]
  })
  round([
    ...side,
    [top * 0.96, high - 0.6],
    [top * 0.84, high],
    [top * 0.72, high - 0.8],
  ])
  for (const run of runs) drip(mesh, one, run)
  shine(mesh, one, start)
  const melted = mesh.data.length
  round([
    [top * 0.72, high - 0.8],
    [top * 0.5, high - 2.2],
    [0, high - 2.6],
  ])
  shine(mesh, { ...one, tones: [one.tones[0], ...one.tones] }, melted)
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

/** The flame shines into the wax, less and less further down. */
function shine({ data }: Mesh, one: Candle, start: number) {
  const { at, high, tones, deep, glow, low } = one
  for (let i = start; i < data.length; i += STRIDE) {
    const below = Math.max(0, at[1] + high - data[i + 1])
    const down = Math.min(1, below / deep) ** 0.8
    data[i + 6] = mix(tones[1], tones[2], down)
    data[i + 7] = 0.5
    data[i + 8] = mix(1, low, down) + glow * Math.exp(-below / 13)
  }
}

/** A drop that has set, around the end of a run. */
const DROP: Outline = [
  [0.3, -2.4],
  [1.6, -1.6],
  [2.2, 0],
  [1.8, 2.2],
  [1.1, 4.4],
]

/** Wax that has run down from the rim. */
function drip(mesh: Mesh, one: Candle, [turn, long]: [number, number]) {
  const { at, high, wide } = one
  const [s, c] = [Math.sin(turn), Math.cos(turn)]
  const spot = (down: number, out: number): Point => {
    const far = mix(wide[1], wide[0], down / high) + out
    return [at[0] + far * s, at[1] + high - down, at[2] + far * c]
  }
  const line = [spot(0.6, -1.4), spot(2.4, 0), spot(long * 0.55, 0.1)]
  tube(mesh, curve([...line, spot(long, 0.2)], 4), 1.4, 5)
  turned(mesh, DROP, spot(long, 0.1), 7)
}
