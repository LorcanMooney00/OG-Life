import { Mesh, STRIDE, type Point } from '../../../geometry'
import { GLOW } from '../../../shaders'
import type { Part } from '../../shapes'

type Halo = {
  at: Point
  /** How far it reaches across, and up. */
  size: [number, number]
  /** How bright its middle is, from 0 to 1. */
  bright: number
  /** Whether it lies on the shelf, or is drawn out to a tip like the flame. */
  form?: 'lying' | 'flame'
}
/** How far up the brightest spot of a flame is, which is where it is widest. */
const LOWER = 0.34

/** The outline of a flame that is one wide and one high: round below, and drawn
 * out to a tip that leans a little. */
function outline(a: number): [x: number, y: number] {
  const up = (1 - Math.cos(a)) / 2
  const out = Math.sin(a) * (1 - up) ** 0.55 * (0.78 + 0.62 * up)
  return [out + 0.35 * up ** 2.4, up]
}

/** Soft glows of one colour, which can each be as bright as they need to be. */
export function halos(all: Halo[], colour: string): Part {
  const mesh = new Mesh()
  for (const { at, size, bright, form } of all) {
    // The light fades by the third power towards the edge of a glow.
    const start = 1 - bright ** (1 / 3)
    mesh.grid(32, 1, (u, v) => {
      const a = u * Math.PI * 2
      const [x, y] = [v * size[0] * Math.sin(a), v * size[1] * Math.cos(a)]
      const [out, up] = outline(a)
      const by = {
        round: [x, y, 0],
        lying: [x, 0, -y],
        flame: [v * out * size[0], v * (up - LOWER) * size[1], 0],
      }[form ?? 'round']
      const spot = at.map((n, axis) => n + by[axis]) as Point
      return [spot, [0, 0, 1], start + (1 - start) * v, 0]
    })
  }
  return { mesh, kind: GLOW, colour, grainScale: 0 }
}

/** A flame that stands on `foot`. */
export function flame(
  [x, y, z]: Point,
  [wide, high]: [number, number],
  { colour, heart }: { colour: string; heart: number },
): Part {
  const mesh = new Mesh().grid(28, 1, (u, v) => {
    const [out, up] = outline(u * Math.PI * 2)
    const tall = LOWER + (up - LOWER) * v
    return [[x + v * out * wide, y + high * tall, z], [0, 0, 1], v, 0]
  })
  return { mesh, kind: GLOW, colour, grainScale: heart }
}

type Shine = {
  bright: number
  /** How far off it is half as bright. */
  near?: number
  /** How far it gets round to what faces away, as in wax. */
  wrap?: number
  /** Where in the mesh what it shines on begins. */
  start?: number
}

/** The light of a flame on whatever is near and faces it, as nothing but the
 * lamp lights anything here. */
export function firelit(
  mesh: Mesh,
  at: Point,
  { bright, near = 40, wrap = 0, start = 0 }: Shine,
) {
  const { data } = mesh
  for (let i = start; i < data.length; i += STRIDE) {
    const way = at.map((n, axis) => n - data[i + axis])
    const far = Math.hypot(...way) || 1
    const turned = way.reduce((sum, n, axis) => sum + n * data[i + 3 + axis], 0)
    const faces = Math.max(0, (turned / far + wrap) / (1 + wrap))
    data[i + 8] += (bright * faces) / (1 + (far / near) ** 2)
  }
  return mesh
}
