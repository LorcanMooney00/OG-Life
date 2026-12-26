import { place, type Matrix, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { chance } from '../fir'

const SCALES = 66
const GOLDEN = 2.399963

/** A pine cone one long, that stands on its stem until it is laid down. */
export function cone(mesh: Mesh, to: Matrix) {
  add(
    mesh,
    (m) => {
      add(
        m,
        (core) =>
          core.lathe(
            [
              [0, 0],
              [0.2, 0.06],
              [0.24, 0.35],
              [0.14, 0.75],
              [0, 0.95],
            ],
            ...([0, 0, 0, 10] as const),
          ),
        { tone: 'hide0' },
      )
      for (let i = 0; i < SCALES; i++) {
        const t = i / (SCALES - 1)
        // Widest a third of the way up, and shut at the tip.
        const out = 0.34 * Math.sin(Math.PI * (0.16 + 0.8 * t) ** 0.8) ** 0.8
        const lift = 8 + 62 * t + 8 * chance(i, 2)
        const turn = i * GOLDEN * (180 / Math.PI)
        add(m, (one) => scale(one, 0.15 + 0.85 * out), {
          to: place([0, 0.06 + 0.8 * t, 0], 1, turn, -lift),
        })
      }
    },
    { to },
  )
}

/** One scale, which points at the reader and is pale along its thick edge. */
function scale(mesh: Mesh, long: number) {
  const outline = (t: number): Point => {
    const a = (t - 0.5) * Math.PI
    return [Math.sin(a) * 0.15, 0, long - 0.1 + Math.cos(a) * 0.1]
  }
  for (const [tone, near, far] of [
    ['cone0', 0.3, 0.86],
    ['cone1', 0.86, 1],
  ] as const)
    add(
      mesh,
      (m) =>
        m.grid(4, 1, (u, v) => {
          const [x, , z] = outline(u)
          const n = near + (far - near) * v
          return [
            [x * n, 0.02 * n, z * n],
            [x * 2, 0.8, 0.5],
            0,
            0,
            0.15 + 0.85 * n ** 3,
          ]
        }),
      { tone },
    )
  // Its thick outer edge, seen from the front.
  add(
    mesh,
    (m) =>
      m.grid(4, 1, (u, v) => {
        const [x, , z] = outline(u)
        return [
          [x, 0.02 - 0.05 * v, z - 0.02 * v],
          [x * 3, -0.1, 1],
          0,
          0,
          0.8 - 0.5 * v,
        ]
      }),
    { tone: 'cone1' },
  )
}
