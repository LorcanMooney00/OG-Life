import { Mesh, place, type Point } from '../../geometry'
import { onDial } from './art'
import { turned, type Outline } from './turned'

const ROUND = 29
/** What is turned stands up, and this lays it on the front. */
export const onFront = (at: Point) => place(at, 1, 0, 90)

/** The ring that holds the glass, from its foot over to the dial. Its outer side is in the
 * shade, or it would shine in dots. */
const ring: Outline = [
  [ROUND + 5.6, 0, 0.1],
  [ROUND + 6.2, 1.6, 0.15],
  [ROUND + 5.6, 4, 0.5],
  [ROUND + 4, 5.8],
  [ROUND + 2, 5.8],
  [ROUND + 0.6, 4.4, 1.4],
  [ROUND, 1, 1.6],
]
/** What the hand turns on. */
const hub: Outline = [
  [4.6, 1, 0.6],
  [4.4, 2.2],
  [2.8, 2.8],
  [2.4, 3.8],
  [0, 4.4],
]
export function bezel(mesh: Mesh, at: Point) {
  turned(mesh, ring, onFront(at), { steps: 48 })
  turned(mesh, hub, onFront(at), { steps: 16 })
}

/** The dial itself, which is lighter than what the lamp makes of it. */
export function face(mesh: Mesh, [cx, cy, cz]: Point) {
  mesh.grid(40, 3, (u, v) => {
    const a = u * Math.PI * 2
    const [x, y] = [v * Math.sin(a), v * Math.cos(a)]
    return [
      [cx + x * ROUND, cy + y * ROUND, cz + 1],
      [0, 0, 1],
      ...onDial(0.5 + x / 2, 0.5 - y / 2),
      1.55 - 0.4 * v * v,
    ]
  })
}

/** How far round the glass goes from its middle to its edge, and how high it is. */
const BENT = 1.1
const BULGE = 16
/** The glass over it, bent enough to show the window high up on the left. */
export function glass(at: Point) {
  const outline = Array.from({ length: 7 }, (_, i): [number, number] => {
    const a = (1 - i / 6) * BENT
    return [
      (ROUND * Math.sin(a)) / Math.sin(BENT),
      2 + BULGE * (Math.cos(a) - Math.cos(BENT)),
    ]
  })
  const mesh = new Mesh()
  turned(mesh, outline, onFront(at))
  return mesh
}
