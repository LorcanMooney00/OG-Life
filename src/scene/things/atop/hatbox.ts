import type { Mesh, Point } from '../../geometry'

/** Half as wide as the box is, how high, and how much of that is its lid. */
const ROUND = 68
const TALL = 48
const LID = 17
const EDGE = TALL - LID

/** From its foot up: how far out it is, how high, how far it faces up, and how much
 * light gets there. Right under the lid it faces down, as there is always shade. */
const outline: [out: number, y: number, up: number, open: number][] = [
  [ROUND, 0, 0, 0.35],
  [ROUND, 8, 0, 0.8],
  [ROUND, EDGE - 7, 0, 0.95],
  [ROUND, EDGE, -1, 0.3],
  [ROUND + 3, EDGE, -0.7, 0.6],
  [ROUND + 3, EDGE + 1.5, 0, 1.15],
  [ROUND + 3, TALL - 1.5, 0.1, 1],
  [ROUND, TALL, 0.9, 0.5],
  [0, TALL, 1, 1],
]

/** A round box with a lid, as for a hat. */
export function hatbox(mesh: Mesh) {
  mesh.grid(32, outline.length - 1, (u, v) => {
    const [out, y, up, open] = outline[Math.round(v * (outline.length - 1))]
    const turn = u * Math.PI * 2
    const [x, z] = [Math.sin(turn), Math.cos(turn)]
    const flat = Math.sqrt(1 - up * up)
    const facing: Point = [x * flat, up, z * flat]
    return [[x * out, y, z * out], facing, (turn * ROUND) / 90, y / 90, open]
  })
}

/** Something flat on its side, from `x0` to `x1` around it and that much off it. */
function patch(
  mesh: Mesh,
  [x0, y0, x1, y1]: [number, number, number, number],
  off: number,
) {
  mesh.grid(Math.ceil((x1 - x0) / 12), 1, (u, v) => {
    const turn = (x0 + u * (x1 - x0)) / ROUND
    const way: Point = [Math.sin(turn), 0, Math.cos(turn)]
    const out = ROUND + off
    return [[way[0] * out, y0 + v * (y1 - y0), way[2] * out], way, 0, 0]
  })
}

/** A label of old paper, and two lines written on it. */
export const label = (mesh: Mesh) => patch(mesh, [-19, 8, 19, 25], 0.6)
export function writing(mesh: Mesh) {
  patch(mesh, [-13, 18, 13, 20], 1.1)
  patch(mesh, [-13, 13, 4, 14.5], 1.1)
}
