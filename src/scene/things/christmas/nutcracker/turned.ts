import type { Tone } from '../../../bricks/palette'
import type { Matrix, Mesh, Point } from '../../../geometry'
import { add } from '../../shapes'

/** From the shelf up, as how far out it is and how high. Twice the same spot is a sharp
 * edge. */
export type Outline = [radius: number, y: number][]

/** How far round to either side it is made. What is behind that is never in sight. */
const ROUND = 2.2

/** The spot on something round at one point of its outline, `turn` from the front, and the
 * way it faces there. */
export function spotOf(outline: Outline, i: number, turn: number) {
  const [r, y] = outline[i]
  const [a, b] = [outline[Math.max(0, i - 1)], outline[i + 1] ?? outline[i]]
  const [run, rise] = [b[1] - a[1], a[0] - b[0]]
  const long = Math.hypot(run, rise) || 1
  const [s, c] = [Math.sin(turn), Math.cos(turn)]
  const spot: Point = [s * r, y, c * r]
  const facing: Point = [(s * run) / long, rise / long, (c * run) / long]
  return { spot, facing }
}

type Turned = {
  tone?: Tone
  at?: Point
  steps?: number
  round?: number
  to?: Matrix
  /** How much light gets to it, this far round and up from its foot. */
  open?: (turn: number, y: number) => number
}

/** Off the lathe, and painted in one colour. */
export const turned = (
  mesh: Mesh,
  outline: Outline,
  {
    tone,
    at: [x, y, z] = [0, 0, 0],
    steps = 28,
    round = ROUND,
    to,
    open = () => 1,
  }: Turned = {},
) =>
  add(
    mesh,
    (m) =>
      m.grid(steps, outline.length - 1, (u, v) => {
        const i = Math.round(v * (outline.length - 1))
        const turn = (u * 2 - 1) * round
        const { spot, facing } = spotOf(outline, i, turn)
        return [
          [x + spot[0], y + spot[1], z + spot[2]],
          facing,
          ...([0, 0, open(turn, spot[1])] as const),
        ]
      }),
    { tone, to },
  )

/** A bead or a cord around something, this thick. */
export const ring = (radius: number, y: number, thick: number): Outline =>
  [-1.5, -0.5, 0.5, 1.5].map((a) => {
    return [radius + thick * Math.cos(a), y + thick * Math.sin(a)]
  })

/** Black lacquer shines most, in a line down its left. */
export const gleam = (turn: number) =>
  1.1 + 7 * Math.exp(-(((turn + 0.6) / 0.17) ** 2))

/** How much light gets to a height right under something that sticks out over it there. */
export const under = (y: number, edge: number) =>
  y < edge ? 1 - 0.6 * Math.exp((y - edge) / 5) : 1
