import { Mesh, place, STRIDE, type Point } from '../../geometry'
import { add, curve, tube } from '../shapes'
import { onLabel, spotOf, type Plain } from './art'
import { GLASS_JAR } from './glass'

/** Half as wide and as high as it is, and where its middle hangs. */
export const HALF: [wide: number, high: number] = [33.4, 14.8]
const HANGS: Point = [0, 47, GLASS_JAR.round + 2.4]
const ASKEW = 2.5
/** The twine is tied under the thread. */
const TIED = 91.5
const OUT = GLASS_JAR.neck + 1.4

function plain(mesh: Mesh, colour: Plain, draw: (mesh: Mesh) => void) {
  const start = mesh.data.length
  draw(mesh)
  const [u, v] = spotOf(colour)
  for (let i = start; i < mesh.data.length; i += STRIDE) {
    mesh.data[i + 6] = u
    mesh.data[i + 7] = v
  }
}

/** Card that hangs from twine round the neck of the jar, a little askew. */
export function label() {
  const mesh = new Mesh()
  const cord = (line: Point[], thick = 1) =>
    plain(mesh, 'twine', (m) => tube(m, line, thick, 7))
  for (const [up, wound] of [
    [0, 0.2],
    [2, -0.3],
  ])
    cord(
      Array.from({ length: 49 }, (_, i): Point => {
        const a = (i / 48) * 2 * Math.PI
        const high = TIED + up + wound * Math.sin(a)
        return [OUT * Math.sin(a), high, OUT * Math.cos(a)]
      }),
    )
  const [wide, high] = HALF
  const [, middle, front] = HANGS
  for (const side of [-1, 1]) {
    // Over the shoulder and through a hole in the card.
    cord(
      curve([
        [side * 1.5, TIED + 1, OUT + 1],
        [side * 6, 82, 32.6],
        [side * 11, 72, front - 0.6],
        [side * 17, middle + high - 3.6, front + 1.6],
      ]),
    )
    // A bow, with its ends.
    cord(
      curve([
        [0, TIED + 1, OUT + 1.6],
        [side * 6, TIED + 6, OUT + 3],
        [side * 13, TIED + 4, OUT + 0.6],
        [side * 11, TIED - 1.5, OUT + 0.8],
        [0, TIED + 1, OUT + 2],
      ]),
      0.9,
    )
    cord(
      curve([
        [0, TIED + 1, OUT + 1.8],
        [side * 4, TIED - 5, OUT + 4.4],
        [side * 9, TIED - 13, OUT + 7],
      ]),
      0.8,
    )
  }
  const to = place(HANGS, 1, 0, 0, ASKEW)
  const bend = (x: number) => 1.4 * (1 - x * x)
  // Its edge has some thickness, which the light catches.
  const edge = (m: Mesh) =>
    m.grid(4, 1, (u, v) => {
      const corners = [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ]
      const [x, y] = corners[Math.round(u * 4)]
      return [
        [x * wide, y * high, bend(x) - 1.2 * v],
        [x * 0.7, y * 0.7, 0.14],
        0,
        0,
      ]
    })
  plain(mesh, 'card', (m) => add(m, edge, { to }))
  add(
    mesh,
    (m) =>
      m.grid(12, 2, (u, v) => {
        const x = 2 * u - 1
        const n = Math.hypot(2.8 * x, wide)
        const [s, t] = onLabel(u, 1 - v)
        return [
          [x * wide, (2 * v - 1) * high, bend(x)],
          [(2.8 * x) / n, 0, wide / n],
          s,
          t,
        ]
      }),
    { to },
  )
  return mesh
}
