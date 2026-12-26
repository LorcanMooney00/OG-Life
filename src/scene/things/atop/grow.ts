import { chance } from '../../bricks/mosaic'
import { spotOf, type Tone } from '../../bricks/palette'
import { unit, type Mesh, type Point } from '../../geometry'
import { leaf } from './leaf'
import { along, thread } from './stem'

/** One stem of the ivy, with leaves to its left and right in turn. */
export type Stem = {
  line: Point[]
  /** How long the leaves are at first, and at its end. */
  sizes: [first: number, last: number]
  /** How far along the first leaf is, from 0 to 1, and from one to the next. */
  from: number
  apart: number
  /** Whether the last leaves are young ones. */
  young?: boolean
}

const spot = (tone: Tone) => spotOf(tone, 'emerald')
/** Old leaves and young ones. The next colour in the palette is that of the veins. */
const OLD = (['fir1', 'fir1', 'fir2', 'vine1'] as const).map(spot)
const YOUNG = (['fir3', 'vine2'] as const).map(spot)
const PALER = spot('fir2') - spot('fir1')
const BARK = spot('bark2')

/** What is this far forward is just in front of the crown of the bookcase. */
const FRONT = 158

/** Deep between the leaves there is less light. */
const openAt = ([x, y, z]: Point) =>
  Math.max(0.35, Math.min(1, Math.hypot(x / 100, (y - 45) / 55, z / 60) * 0.9))

/** Grows a stem. `seed` makes it different from the others. */
export function grow(mesh: Mesh, stem: Stem, seed: number) {
  const { line, sizes, from, apart, young } = stem
  thread(mesh, line, 1.1, BARK, 0.7)
  const spots = along(line, from, apart)
  spots.forEach(({ t, at: root, way }, i) => {
    const luck = (n: number) => chance(i * 9 + n, seed) - 0.5
    const grown = sizes[0] + (sizes[1] - sizes[0]) * t
    const size = grown * (1 + 0.3 * luck(1))
    const hangs = way[1] < -0.5
    // To the left or the right of the stem, as the reader sees it.
    const side = i === spots.length - 1 ? 0 : (i + seed) % 2 ? 1 : -1
    const flat = Math.hypot(way[0], way[1]) || 1
    const ax = (side * way[1]) / flat
    const ay = (-side * way[0]) / flat
    const stalk = size * (0.42 + 0.25 * luck(2))
    const at: Point = [
      root[0] + (ax + way[0] * 0.4) * stalk,
      root[1] + (ay + way[1] * 0.4) * stalk + (hangs ? 5 : 2),
      root[2] + 6 + 6 * luck(3),
    ]
    // One that reaches below the edge of the crown lies in front of it.
    if (root[2] > 110 && at[1] < size) at[2] = Math.max(at[2], FRONT)

    // They face the reader and a little outwards. Those of a stem that hangs down have
    // their tips down as well, and the others have them all around the plant.
    const faces = unit([
      at[0] * (hangs ? 0.002 : 0.005) + 0.8 * luck(4),
      0.3 + 0.7 * luck(5),
      1,
    ])
    let x = 0.6 * (ax + luck(6))
    let y = -1
    if (!hangs) {
      const out = Math.hypot(at[0], at[1] - 70) || 1
      x += 0.4 * way[0] + (0.8 * at[0]) / out
      y = 0.6 * ay + 0.4 * way[1] + (0.5 * (at[1] - 70)) / out
    }
    const off = x * faces[0] + y * faces[1]
    const up = unit([x - off * faces[0], y - off * faces[1], -off * faces[2]])

    const kinds = young && t > 0.72 + 0.3 * luck(7) ? YOUNG : OLD
    const kind = kinds[Math.floor(chance(i, seed + 9) * kinds.length)]
    const tone = kind + 0.5 * luck(8) * PALER
    const open = openAt(at)
    thread(mesh, [root, at], 0.8, BARK, open * 0.7)
    leaf(mesh, { at, up, faces, size, tone, paler: PALER, open })
  })
}
