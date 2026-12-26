import { STRIDE, unit, type Mesh, type Point } from '../../../geometry'

/** Which way the reader is from here, and the lamp. */
const READER = unit([-0.27, 0.06, 1])
const LAMP = unit([-0.5, 0.5, 0.75])
/** The window that the shader has in the rims of whatever is brass. */
const WINDOW: Point = [0.701, 0.661, -0.27]
/** Polished brass has the dark of the room in it wherever there is no light. */
const DARK = -0.6

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** The light of a flame on a spot that faces `n`, a soft one all over that side and a sharp
 * one where it can be seen in the brass. */
function light(at: Point, n: Point, flame: Point) {
  const [x, y, z] = [flame[0] - at[0], flame[1] - at[1], flame[2] - at[2]]
  const far = Math.hypot(x, y, z)
  const to: Point = [x / far, y / far, z / far]
  const half = unit([to[0] + READER[0], to[1] + READER[1], to[2] + READER[2]])
  const soft = Math.max(0, (dot(n, to) + 0.4) / 1.4) ** 2
  const sharp = Math.max(0, dot(n, half)) ** 24
  return (
    (5 * soft) / (1 + (far / 70) ** 2) + (15 * sharp) / (1 + (far / 90) ** 2)
  )
}

/** Lights polished brass from `start` on in the mesh. */
export function gleam({ data }: Mesh, flames: Point[], start: number) {
  for (let i = start; i < data.length; i += STRIDE) {
    const at: Point = [data[i], data[i + 1], data[i + 2]]
    const n: Point = [data[i + 3], data[i + 4], data[i + 5]]
    let shows = 3 * Math.max(0, dot(n, LAMP)) ** 2
    for (const flame of flames) shows += light(at, n, flame)
    // That window would make its rims as pale as tin.
    const rim = Math.max(0, dot(n, WINDOW)) * (1 - dot(n, READER)) ** 4
    data[i + 8] = (DARK + data[i + 8] * shows) * Math.max(0, 1 - 6 * rim)
  }
}
