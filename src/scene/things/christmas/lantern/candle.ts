import { spotOf } from '../../../bricks/palette'
import { STRIDE, type Mesh, type Point } from '../../../geometry'
import { add, curve, tube } from '../../shapes'

/** How thick it is, where it stands, and how high the wax is. */
const RADIUS = 15
const FOOT = 21
export const TOP = 82

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Wax with a hollow top that is about to run over, and its wick. */
export function candle(mesh: Mesh) {
  const side: [number, number][] = [
    [RADIUS + 1.5, FOOT],
    ...Array.from({ length: 7 }, (_, i): [number, number] => [
      RADIUS - 0.4 * Math.sin(i),
      FOOT + 2 + ((TOP - FOOT - 4) * i) / 6,
    ]),
    [RADIUS - 0.6, TOP - 0.6],
    [RADIUS - 2, TOP],
    [RADIUS - 3.5, TOP - 1.4],
    [RADIUS - 6, TOP - 2.6],
    [0, TOP - 3],
  ]
  const start = mesh.data.length
  mesh.lathe(side, 0, 0, 0, 36)
  // Where it did run over.
  for (const [turn, long] of [
    [-0.5, 26],
    [0.35, 15],
    [1.25, 36],
  ]) {
    const at = (y: number, out: number): Point => [
      (RADIUS + out) * Math.sin(turn),
      y,
      (RADIUS + out) * Math.cos(turn),
    ]
    const line = curve([
      at(TOP - 1, -2),
      at(TOP - 3, 0),
      at(TOP - long * 0.6, 0.2),
      at(TOP - long, 0.3),
    ])
    add(mesh, (m) => tube(m, line, 1.8, 6))
    add(mesh, (m) =>
      m.lathe(
        [
          [0, -3.2],
          [2, -2.4],
          [2.8, 0],
          [1.7, 3],
          [0, 4],
        ],
        ...at(TOP - long, 0),
        10,
      ),
    )
  }
  // The flame shines into the wax, less and less further down.
  for (let i = start; i < mesh.data.length; i += STRIDE) {
    const depth = (TOP - mesh.data[i + 1]) / 46
    const down = Math.max(0, Math.min(1, depth)) ** 0.8
    mesh.data[i + 6] = mix(
      spotOf('wax0', 'emerald'),
      spotOf('wax2', 'emerald'),
      down,
    )
    mesh.data[i + 7] = 0.5
    mesh.data[i + 8] = 1 - 0.35 * down
  }
  const wick = curve([
    [0, TOP - 4, 0],
    [0.4, TOP + 3, 0],
    [1.8, TOP + 8, 0],
  ])
  add(mesh, (m) => tube(m, wick, 0.9, 5), { tone: 'hide0' })
}
