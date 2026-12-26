import { Mesh, STRIDE, type Point } from '../../geometry'
import { BRASS } from '../../shaders'
import { add, tube, type Part } from '../shapes'

/** `at` is its middle, and `hangs` where the thread that holds it is tied. */
export type Bauble = { at: Point; radius: number; hangs?: Point }
/** In the birthstones of both, and in gold. */
const tones = {
  gold: 'ballGold',
  emerald: 'ballGreen',
  ruby: 'ballRed',
} as const
export type Colour = keyof typeof tones

const ball = (high: number) =>
  Array.from({ length: high + 1 }, (_, i): [number, number] => {
    const a = (i / high) * Math.PI
    return [Math.sin(a), -Math.cos(a)]
  })
/** The little cap it hangs from. */
const cap: [number, number][] = [
  [0.26, 0.94],
  [0.26, 1.16],
  [0.2, 1.2],
  [0.07, 1.22],
  [0.07, 1.42],
  [0, 1.44],
]
const sized = (outline: [number, number][], radius: number) =>
  outline.map(([r, h]) => [r * radius, h * radius] as [number, number])

/** Baubles of each colour. Small ones look as round with fewer steps `round` and
 * `high`. */
export function baubles(
  all: Partial<Record<Colour, Bauble[]>>,
  { round = 24, high = 14 } = {},
): Part {
  const mesh = new Mesh()
  const each = Object.entries(all).flatMap(([colour, some]) =>
    some.map((one) => ({ ...one, tone: tones[colour as Colour] })),
  )
  for (const { at, radius, tone } of each)
    add(mesh, (m) => m.lathe(sized(ball(high), radius), ...at, round), { tone })
  // Hardly any light comes from below, which makes them round.
  for (let i = 0; i < mesh.data.length; i += STRIDE)
    mesh.data[i + 8] = 0.1 + 0.9 * Math.max(0, mesh.data[i + 4] * 0.6 + 0.4)
  for (const { at, radius, hangs } of each) {
    const hook: Point = [at[0], at[1] + 1.3 * radius, at[2]]
    const steps = Math.min(10, round >> 1)
    add(
      mesh,
      (m) => {
        if (hangs) tube(m, [hook, hangs], 0.5, 4)
        m.lathe(sized(cap, radius), ...at, steps)
      },
      { tone: 'ballCap' },
    )
  }
  return { mesh, kind: BRASS, art: 'tones', grainScale: 0.72 }
}
