import { Mesh, type Point } from '../../geometry'
import { BRASS } from '../../shaders'
import type { Part } from '../shapes'

export type Bauble = { at: Point; radius: number }
/** Mirrored glass, in the birthstones of both and in gold. */
const colours = { gold: '#ffe2ae', emerald: '#2fd08a', ruby: '#ff3a5e' }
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

/** Baubles of each colour. `at` is the middle of one. */
export function baubles(all: Partial<Record<Colour, Bauble[]>>): Part[] {
  const caps = new Mesh()
  const parts = Object.entries(all).map(([name, some]): Part => {
    const mesh = new Mesh()
    for (const { at, radius } of some) {
      mesh.lathe(sized(round, radius), ...at, 24)
      caps.lathe(sized(cap, radius), ...at, 10)
    }
    const colour = colours[name as Colour]
    return { mesh, kind: BRASS, colour, grainScale: 0.62 }
  })
  return [...parts, { mesh: caps, kind: BRASS, colour: '#c9b396' }]
}
