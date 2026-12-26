import { place, STRIDE, type Mesh, type Point } from '../../geometry'
import { add } from '../shapes'
import { block } from './block'
import { bead, DULL, EDGES, plate, type Outline } from './brass'
import { roof } from './lanternRoof'

/** Where the posts stand, how thick they are, and where the glass is between. */
export const POST = 35
export const THICK = 3
export const [LOW, HIGH] = [20, 148]
const KNOB: Outline = [
  [1.4, 0],
  [1.4, 3],
  [3.2, 5],
  [3.2, 7],
  [0, 8.4],
]

/** Everything of brass: the foot, the posts, the roof, its chimney and ring. */
export function metalwork(mesh: Mesh) {
  const start = mesh.data.length
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      mesh.lathe(
        [
          [0, 0],
          [5, 0],
          [6.5, 3],
          [5, 7],
        ],
        ...([x * 38, 0, z * 38, 14] as const),
      )
      const [a, b] = [x * POST, z * POST]
      block(
        mesh,
        [a - THICK, LOW - 2, b - THICK],
        [a + THICK, HIGH + 2, b + THICK],
        { edges: EDGES, round: 1.2 },
      )
    }
  plate(mesh, 47, 6, 13)
  plate(mesh, 42, 13, 20)
  // The rails that hold the glass, below and above.
  for (const [y, high] of [
    [LOW, 5],
    [HIGH - 6, 6],
  ])
    for (const side of [0, 90, 180, 270])
      add(
        mesh,
        (m) =>
          block(m, [-POST, y, POST - 2], [POST, y + high, POST + 2], {
            ...{ edges: EDGES, round: 1 },
          }),
        { to: place([0, 0, 0], 1, side) },
      )
  for (const side of [0, 90, 180, 270])
    add(mesh, arch, { to: place([0, 0, 0], 1, side) })
  // The little knob of its door.
  add(mesh, (m) => m.lathe(KNOB, 0, 0, 0, 12), {
    to: place([POST, 84, POST + THICK], 1, 0, 90),
  })
  plate(mesh, 42, 147, 153)
  plate(mesh, 47, 153, 158)
  roof(mesh)
  for (let i = start; i < mesh.data.length; i += STRIDE)
    mesh.data[i + 8] *= DULL
}

/** The lower edge of the curved plate in the upper corners of a side. */
export function archAt(u: number, z: number): Point {
  const x = (u * 2 - 1) * (POST - THICK)
  return [x, HIGH - 8 - 17 * Math.abs(u * 2 - 1) ** 2.6, z]
}

/** That plate, with a bead along it. */
function arch(mesh: Mesh) {
  const top = HIGH - 5
  const at = (u: number) => archAt(u, POST + 0.6)
  mesh.grid(14, 1, (u, v) => {
    const [x, y, z] = at(u)
    const up = y + (top - y) * v
    return [[x, up, z], [0, 0, 1], x / 90, up / 90]
  })
  const line = Array.from({ length: 15 }, (_, i) => archAt(i / 14, POST + 1.8))
  bead(mesh, line, 1)
}

/** The glass on its four sides. */
export function panes(mesh: Mesh) {
  for (const side of [0, 90, 180, 270])
    add(mesh, (m) => m.sheet(-POST, LOW, POST, HIGH, POST), {
      to: place([0, 0, 0], 1, side),
    })
}
