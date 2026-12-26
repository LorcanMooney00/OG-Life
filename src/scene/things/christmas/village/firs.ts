import type { Tone } from '../../../bricks/palette'
import { Mesh, place, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { chance } from '../fir'
import { copy, skin } from './forms'

const greens: Tone[] = ['fir1', 'fir2', 'fir2', 'fir3']

/**
 * One bough, one long: it hangs down to its tip, and to both sides like a roof.
 * The snow lies on it from a little further out.
 */
function bough(droop: number, broad: number, snowy: boolean) {
  const [from, lift] = snowy ? [0.4, 0.03] : [0, 0]
  const wide = broad * (snowy ? 0.76 : 1)
  const along = (v: number) => from + (1 - from) * v
  return skin(
    new Mesh(),
    [2, 2],
    (u, v) => {
      const s = along(v)
      const side = 0.5 - u
      const w = wide * Math.sin(Math.PI * (0.12 + 0.86 * s)) ** 0.8
      const y = s * 0.25 - droop * s * s - Math.abs(side) * 0.5 * wide
      return [side * w, y + lift, s]
    },
    (_, v) => 0.3 + 0.7 * along(v),
  )
}

/** A small fir with snow on every bough. */
export function fir(
  [green, snow]: [green: Mesh, snow: Mesh],
  at: Point,
  { tall, seed }: { tall: number; seed: number },
) {
  const trunk: [number, number][] = [
    [tall * 0.045, -4],
    [tall * 0.035, tall * 0.3],
  ]
  add(green, (m) => m.lathe(trunk, ...at, 7), { tone: 'bark1' })
  const tiers = Math.round(4 + tall / 12)
  for (let i = 0; i < tiers; i++) {
    const up = i / (tiers - 1)
    const long = tall * (0.05 + 0.32 * (1 - up) ** 0.85)
    const count = Math.round(5 + 9 * (1 - up))
    const shape = [0.62 + 0.3 * up, 0.33 + 0.2 * up] as const
    const [bare, white] = [bough(...shape, false), bough(...shape, true)]
    for (let j = 0; j < count; j++) {
      const n = seed * 100 + i * 17 + j
      const turn = ((j + (i % 2) / 2 + 0.5 * chance(n)) / count) * 360
      const y = at[1] + tall * (0.17 + 0.75 * up + 0.02 * chance(n, 2))
      const size = long * (0.85 + 0.3 * chance(n, 1))
      const to = place([at[0], y, at[2]], size, turn)
      const tone = greens[Math.floor(chance(n, 3) * greens.length)]
      add(green, (m) => copy(m, bare), { tone, to })
      add(snow, (m) => copy(m, white), { to })
    }
  }
  const tip: [number, number][] = [
    [tall * 0.028, tall * 0.9],
    [tall * 0.02, tall * 0.95],
    [0, tall],
  ]
  add(snow, (m) => m.lathe(tip, ...at, 7))
}
