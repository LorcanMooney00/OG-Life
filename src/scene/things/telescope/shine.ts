import { STRIDE, type Mesh } from '../../geometry'

/** Half way from the lamp to the reader, for something that is turned as this is. What
 * faces there shines most. */
const [X, Y, Z] = [0.385, 0.074, 0.92]

/** Lets what is round go from a streak of light to the dark of the shelf below: `streak`
 * is how much brighter that is, and `narrow` how thin. */
export function shine(
  { data }: Mesh,
  { streak, narrow }: { streak: number; narrow: number },
) {
  for (let i = 0; i < data.length; i += STRIDE) {
    const facing = data[i + 3] * X + data[i + 4] * Y + data[i + 5] * Z
    const lit = Math.max(0, Math.min(1, 0.25 + facing))
    data[i + 8] *= lit + streak * Math.max(0, facing) ** narrow
  }
}
