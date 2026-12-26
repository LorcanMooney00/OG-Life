import { STRIDE, type Mesh } from '../../geometry'
import type { Outline } from '../outline'
import { down, type Band } from './bands'

/** Hardly any light comes from below. `up` is how far a spot faces up. */
export const fromAbove = (up: number) =>
  0.3 + 0.7 * Math.min(1, Math.max(0, up * 0.6 + 0.6))

type Options = {
  steps?: number
  seed?: number
  /** Which part of the band is on it, from its first point to its last. */
  part?: [from: number, to: number]
}

/**
 * Thrown on the wheel by hand, so that it is not quite round. `outline` goes up, and its
 * glaze is that of a band of the picture.
 */
export function thrown(
  mesh: Mesh,
  outline: Outline,
  band: Band,
  { steps = 40, seed = 0, part: [from, to] = [1, 0] }: Options = {},
) {
  const first = mesh.data.length / STRIDE
  mesh.lathe(outline, 0, 0, 0, steps)
  const { data } = mesh
  const ways = outline.map(([r, h], i) => {
    const [s, k] = outline[Math.max(0, i - 1)]
    return Math.hypot(r - s, h - k)
  })
  const long = ways.reduce((sum, n) => sum + n)
  let far = 0
  ways.forEach((way, row) => {
    far += way
    for (let col = 0; col <= steps; col++) {
      const i = (first + row * (steps + 1) + col) * STRIDE
      const a = (col / steps) * Math.PI * 2
      const uneven =
        1 + 0.007 * Math.sin(2 * a + seed) + 0.004 * Math.sin(3 * a + 2 * seed)
      // The picture begins at the back.
      data[i] *= -uneven
      data[i + 2] *= -uneven
      data[i + 3] *= -1
      data[i + 5] *= -1
      data[i + 7] = down(band, from + ((to - from) * far) / long)
      data[i + 8] = fromAbove(data[i + 4])
    }
  })
  return mesh
}
