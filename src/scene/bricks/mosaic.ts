import type { Stone } from '../../lib/bricks/stones'
import type { Point } from '../geometry'
import type { Size } from './frame'
import type { Tone } from './palette'
import type { Brick, Builder } from './pieces'

/** One kind of ground in a picture. Bricks next to each other vary a little. */
export type Patch = {
  tones: Tone[]
  high: number
  studs?: boolean
  /** The longest brick it is laid with. */
  longest?: number
}
/** A spot in a picture: across from its middle, and up from its lower edge. */
export type Spot = readonly [x: number, y: number]

/** Looks thrown together, but is the same every time. */
export function chance(a: number, b = 0) {
  const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return n - Math.floor(n)
}

/** Fills a picture, row by row, with a brick for every few studs. */
export function mosaic(
  on: Builder,
  [across, up]: Size,
  patch: (x: number, y: number) => Patch,
) {
  const at = (col: number, row: number) =>
    patch(col + 0.5 - across / 2, row + 0.5)
  for (let row = 0; row < up; row++)
    for (let col = 0; col < across;) {
      const here = at(col, row)
      const { tones, high, studs = false, longest = 5 } = here
      const most = 1 + Math.floor(chance(col, row) * longest)
      let long = 1
      while (long < most && col + long < across && at(col + long, row) === here)
        long++
      const tone = tones[Math.floor(chance(row, col + 7) * tones.length)]
      on.block(
        [col + long / 2 - across / 2, 0, -row - 0.5],
        [long, high, 1],
        tone,
        { studs },
      )
      col += long
    }
}

/** A branch or a stalk, from one spot to the next. */
export function limb(
  on: Builder,
  spots: Spot[],
  { wide = 0.8, base = 0.4, high = 0.6, tones = ['bark1'] as Tone[] } = {},
) {
  spots.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = spots[i]
    const length = Math.hypot(x1 - x0, y1 - y0)
    const count = Math.max(1, Math.round(length / 2))
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count
      on.block(
        [x0 + (x1 - x0) * t, base, -y0 - (y1 - y0) * t],
        [length / count + 0.25, high, wide],
        tones[(i + j) % tones.length],
        { turn: [Math.atan2(y1 - y0, x1 - x0)], studs: false },
      )
    }
  })
}

/** Five petals around a gold heart, in turn in the colours of `stones`. */
export function blossom(
  on: Builder,
  [x, y]: Spot,
  size: number,
  stones: Stone[],
  base = 0.9,
) {
  const at: Point = [x, base, -y]
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + chance(x, y) * 6
    const petal = on.on(at, [], size, stones[i % stones.length])
    const out: Point = [Math.cos(a) * 0.88, 0, Math.sin(a) * 0.88]
    petal.round(out, 0.68, 0.5, i % 2 ? 4 : 3)
  }
  on.on(at, [], size).round([0, 0.3, 0], 0.42, 0.45, 'gold1')
}

/** Up from the lower edge, and what lies on top after what is beneath it. */
export function inOrder(bricks: Brick[]) {
  const when = ({ at }: Brick) => at[13] + 1.7 * Math.max(0, at[14] - 0.5)
  return bricks
    .map((brick) => ({ brick, at: when(brick) }))
    .sort((a, b) => a.at - b.at)
    .map(({ brick }) => brick)
}
