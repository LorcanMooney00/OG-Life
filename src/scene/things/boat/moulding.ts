import type { Mesh, Point } from '../../geometry'

type Base = {
  /** Its corners as seen from above, as x and z, and how far those are rounded. */
  from: [number, number]
  to: [number, number]
  round: number
  /** From the shelf up: how far out its side is, and how high. */
  outline: [out: number, y: number][]
}
const GRAIN = 420
const ARC = 5

/** A board with a moulded edge, as a joiner planes it. Its back is never seen. */
export function moulded(mesh: Mesh, { from, to, round, outline }: Base) {
  const [x0, z0] = from
  const [x1, z1] = to
  // Along its left side, its front and its right, as where that is and the way it faces.
  const path: [x: number, z: number, p: number, r: number][] = [[x0, z0, -1, 0]]
  for (const [way, x] of [
    [-1, x0 + round],
    [1, x1 - round],
  ])
    for (let i = 0; i <= ARC; i++) {
      const a = ((way < 0 ? ARC - i : i) / ARC) * (Math.PI / 2)
      const [p, r] = [way * Math.sin(a), Math.cos(a)]
      path.push([x + round * p, z1 - round + round * r, p, r])
    }
  path.push([x1, z0, 1, 0])
  const [last, top] = [path.length - 1, outline.length - 1]
  mesh.grid(last, top, (u, v) => {
    const [x, z, p, r] = path[Math.round(u * last)]
    const i = Math.round(v * top)
    const [out, y] = outline[i]
    const [out0, y0] = outline[Math.max(0, i - 1)]
    const [out1, y1] = outline[Math.min(top, i + 1)]
    const long = Math.hypot(out1 - out0, y1 - y0)
    const [flat, up] = [(y1 - y0) / long, (out0 - out1) / long]
    const at: Point = [x + p * out, y, z + r * out]
    return [
      at,
      [p * flat, up, r * flat],
      (x + z) / GRAIN,
      (y - out) / 260 + 0.1,
    ]
  })
  const [inwards, high] = outline[top]
  mesh.grid(1, 1, (u, v) => {
    const x = u ? x1 + inwards : x0 - inwards
    const z = v ? z0 : z1 + inwards
    return [[x, high, z], [0, 1, 0], x / GRAIN, z / 260]
  })
}
