import { Mesh } from '../../geometry'
import { smooth, type Outline } from './turned'

/** Its felt, three layers of it, and the wood on top. */
export const ERASER = { long: 75, deep: 23, high: 18 }
const [HALF, DEEP] = [ERASER.long / 2, ERASER.deep / 2]
const CORNER = 4.6
const FELT = 7.2

/** Its sides from below: how far in from its edge, and how high up. */
const wood: Outline = [
  [2.4, FELT - 0.1],
  [0.6, FELT - 0.1, 0.5],
  [0, FELT + 1.1, 0.9],
  // A hollow for the fingers.
  [0.5, 10.2, 1.2],
  [1.5, 11.4, 1.2],
  [1.5, 12.6, 1.2],
  [0.6, 13.9, 1.2],
  [0.9, 15.8, 1.6],
  [3.2, 17.4, 2],
  [7, 17.9, 2.4],
  [DEEP - 0.1, ERASER.high],
]
const layers = [0, 1, 2]
const thick = FELT / layers.length
const felt: Outline = layers.flatMap((i): Outline => [
  [1.5, thick * i],
  [0.8, thick * i + 0.35, 0.3],
  [0.75, thick * (i + 1) - 0.35, 0.3],
  [1.5, thick * (i + 1)],
])

/** Round a block with rounded corners: where the edge is, that far in, and which way it
 * faces there. */
function around(): {
  at: (inset: number) => [number, number]
  way: number[]
}[] {
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]
  const steps = 7
  const all = corners.flatMap(([x, z], corner) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = ((corner + i / steps) * Math.PI) / 2
      const way = [Math.cos(a), Math.sin(a)]
      const at = (inset: number): [number, number] => {
        const r = Math.max(CORNER - inset, 0)
        const [wide, deep] = [HALF - inset - r, DEEP - inset - r]
        return [x * wide + r * way[0], z * deep + r * way[1]]
      }
      return { at, way }
    }),
  )
  return [...all, all[0]]
}

/** How a spot of the wood or the felt is on its picture: along the grain, and across. */
type Spot = (x: number, across: number, high: number) => [number, number]

function block(
  mesh: Mesh,
  sides: Outline,
  spot: Spot,
  open: (y: number) => number,
) {
  const line = smooth(sides)
  const last = line.length - 1
  const edge = around()
  // How far it is to the middle of the top, along the side.
  const far = line.map(() => 0)
  for (let i = last - 1; i >= 0; i--)
    far[i] =
      far[i + 1] +
      Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1])
  mesh.grid(edge.length - 1, last, (u, v) => {
    const i = Math.round(v * last)
    const { at, way } = edge[Math.round(u * (edge.length - 1))]
    const [inset, y] = line[i]
    const [before, after] = [line[Math.max(0, i - 1)], line[i + 1] ?? line[i]]
    const [inwards, up] = [after[0] - before[0], after[1] - before[1]]
    const long = Math.hypot(inwards, up) || 1
    const [x, z] = at(inset)
    const front = Math.min(1, Math.max(-1, way[1] * 2))
    return [
      [x, y, z],
      [(way[0] * up) / long, inwards / long, (way[1] * up) / long],
      ...spot(x, front * far[i], y),
      open(y),
    ]
  })
}

/** An eraser as one has beside a board: felt under a block of beech. It stands on the
 * ledge, with its middle over 0. */
export function eraser() {
  const mesh = new Mesh()
  const grain = 170
  block(
    mesh,
    wood,
    (x, across) => [x / grain + 0.21, across / grain + 0.34],
    (y) => (y < FELT + 0.3 ? 0.45 : y > 10.6 && y < 13.2 ? 0.86 : 1),
  )
  block(
    mesh,
    felt,
    (x, across, y) => [10 + (x + Math.sign(across) * 9) / 94, 1 - y / FELT],
    // The wood stands out over it, and there is a line of shade between the layers.
    (y) =>
      (1 - 0.55 * Math.exp((y - FELT) / 1.3)) *
      (y % thick < 0.02 || thick - (y % thick) < 0.02 ? 0.25 : 1),
  )
  return mesh
}
