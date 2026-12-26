import { STRIDE, unit, type Mesh } from '../../../geometry'

/** Where across the picture of them each wood is, from its lightest on. That is a little
 * inside its half, as the two may not run into each other. */
export const OAK = [0.03, 0.44]
export const WALNUT = [0.53, 0.44]

/** Up on the left and in front. The lamp itself hangs lower and further in front, which
 * would make the wood look flat. */
const [X, Y, Z] = unit([-0.46, 0.76, 0.46])

/** Gives every spot the wood it has in its light, from `open` and from how much `carve` has
 * dimmed it. */
export function tint({ data }: Mesh, [lightest, wide]: number[]) {
  for (let i = 0; i < data.length; i += STRIDE) {
    const faces = X * data[i + 3] + Y * data[i + 4] + Z * data[i + 5]
    const lit = Math.max(0, Math.min(1, (faces + 0.42) / 1.3))
    const dark = 1 - lit * data[i + 8] * (1 - data[i + 6])
    data[i + 6] = lightest + wide * dark
    // Nor does anything shine on it there.
    data[i + 8] = 1 - 0.7 * dark
  }
}
