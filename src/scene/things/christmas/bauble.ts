import { Mesh, STRIDE, type Point } from '../../geometry'
import { BRASS } from '../../shaders'
import { tube, type Part } from '../shapes'

/** `at` is its middle, and `hangs` where the thread that holds it is tied. */
export type Bauble = { at: Point; radius: number; hangs?: Point }
/** Mirrored glass, in the birthstones of both and in gold. */
const colours = { gold: '#fff2cf', emerald: '#2fd08a', ruby: '#ff3a5e' }
export type Colour = keyof typeof colours

const round = Array.from({ length: 15 }, (_, i): [number, number] => {
  const a = (i / 14) * Math.PI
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

/** Baubles of each colour. */
export function baubles(all: Partial<Record<Colour, Bauble[]>>): Part[] {
  const caps = new Mesh()
  const parts = Object.entries(all).map(([name, some]): Part => {
    const mesh = new Mesh()
    for (const { at, radius, hangs } of some) {
      const hook: Point = [at[0], at[1] + 1.3 * radius, at[2]]
      if (hangs) tube(caps, [hook, hangs], 0.5, 4)
      mesh.lathe(sized(round, radius), ...at, 24)
      caps.lathe(sized(cap, radius), ...at, 10)
    }
    const colour = colours[name as Colour]
    // Hardly any light comes from below, which makes them round.
    for (let i = 0; i < mesh.data.length; i += STRIDE)
      mesh.data[i + 8] = 0.1 + 0.9 * Math.max(0, mesh.data[i + 4] * 0.6 + 0.4)
    return { mesh, kind: BRASS, colour, grainScale: 0.72 }
  })
  return [...parts, { mesh: caps, kind: BRASS, colour: '#c9b396' }]
}
