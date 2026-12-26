import { place, type Mesh, type Point } from '../../../geometry'
import { curve, tube } from '../../shapes'
import { block } from '../block'
import type { Paint } from './colours'
import { bar, box, flat, paint } from './forms'
import { BACK, FLOOR, FRONT, HEARTH, OUTER, WIDE } from './plan'

/** The middle of the lamp's shade. */
export const LAMP: Point = [-19, -8, -20]
/** Where the chairs are, for the shade they throw. */
export const CHAIR: Point = [-18.5, FLOOR + 6, -5]
export const ROCKER: Point = [27.5, FLOOR + 6, -3]

/** The window in the wall that is seen from outside. */
export const sideWindow = (mesh: Mesh) =>
  window_(mesh, [OUTER + 1, -20, 0], [0, 0, -12], 13)

/** What stands in the room below, around the fire. */
export function furniture(mesh: Mesh) {
  rug(mesh)
  armchair(mesh)
  rocker(mesh)
  lamp(mesh)
  picture(mesh, [-10.5, -13], [5, 6])
  picture(mesh, [23.5, -12.5], [8.5, 7])
  firewood(mesh)
  // A window at the left.
  window_(mesh, [-WIDE + 0.9, -20.5, 0], [0, 0, -11], 12)
}

function rug(mesh: Mesh) {
  const [x, z] = [HEARTH - 3, -2]
  for (const [tone, half, deep, up] of [
    ['red0', 20, 10, 0.25],
    ['gold', 18.2, 8.6, 0.35],
    ['red1', 17.2, 7.8, 0.45],
    ['gold', 11, 4.6, 0.55],
    ['red0', 10, 3.9, 0.65],
  ] as const)
    paint(mesh, tone, (m) =>
      flat(
        m,
        [x - half, FLOOR + up, z + deep],
        [
          [2 * half, 0, 0],
          [0, 0, -2 * deep],
        ],
        [10, 3],
      ),
    )
}

function armchair(mesh: Mesh) {
  const to = place([CHAIR[0], FLOOR, CHAIR[2]], 1, 24)
  const soft = (tone: Paint, from: Point, till: Point, round = 1.8) =>
    paint(mesh, tone, (m) => block(m, from, till, { round }), { to })
  soft('red0', [-9, 1.4, -7], [9, 6, 7], 1)
  soft('red1', [-6, 5.4, -4], [6, 9, 7.8])
  soft('red1', [-8.6, 5, -8], [8.6, 19, -3.4], 2.2)
  soft('red2', [-5.6, 8.8, -4.2], [5.6, 16, -1.6], 1.2)
  for (const side of [-1, 1]) {
    soft('red1', [side * 8 - 2.1, 2, -6], [side * 8 + 2.1, 11.6, 7.4], 2)
    paint(
      mesh,
      'dark',
      (m) => box(m, [side * 7.6 - 0.8, 0, 5], [side * 7.6 + 0.8, 1.6, 6.4]),
      { to },
    )
  }
  // A woven throw over its back.
  paint(
    mesh,
    'cream',
    (m) =>
      flat(
        m,
        [-3, 10.6, -1.2],
        [
          [5.6, 0, 0],
          [0, 6, 0],
        ],
        [1, 2],
      ),
    { to },
  )
}

function rocker(mesh: Mesh) {
  const to = place([ROCKER[0], FLOOR, ROCKER[2]], 1, -32)
  const stick = (a: Point, b: Point, thick = 1.3, tone: Paint = 'board0') =>
    paint(mesh, tone, (m) => bar(m, a, b, thick), { to })
  for (const x of [-5.4, 5.4]) {
    const line = curve(
      [
        [x, 2.4, -9],
        [x, 0.7, -3],
        [x, 0.7, 3],
        [x, 2.2, 8],
      ],
      2,
    )
    paint(mesh, 'board0', (m) => tube(m, line, 0.7, 4), { to })
    stick([x, 1, 4.6], [x, 12, 5])
    stick([x, 1, -4], [x * 1.05, 21, -8.4], 1.5)
    stick([x, 11.8, 6.4], [x, 12.6, -6], 1.7)
  }
  paint(mesh, 'board1', (m) => box(m, [-5.8, 6.6, -4.6], [5.8, 7.8, 5.6]), {
    to,
  })
  paint(
    mesh,
    'red1',
    (m) => block(m, [-5, 7.6, -4], [5, 9.2, 5], { round: 0.7 }),
    { to },
  )
  for (const y of [11, 14, 17])
    stick([-5.4, y, -5.2 - y * 0.15], [5.4, y, -5.2 - y * 0.15], 1.1)
  stick([-6, 20.4, -8.3], [6, 20.4, -8.3], 2.2)
}

function lamp(mesh: Mesh) {
  const [x, y, z] = LAMP
  paint(mesh, 'gold', (m) =>
    m.lathe(
      [
        [3, 0],
        [2.6, 1],
        [0.7, 1.6],
        [0.7, y - FLOOR - 2],
      ],
      x,
      FLOOR,
      z,
      6,
    ),
  )
  paint(
    mesh,
    'core',
    (m) =>
      m.lathe(
        [
          [5.4, -3.6],
          [4.4, 0],
          [3.2, 3.4],
        ],
        x,
        y,
        z,
        14,
      ),
    { bright: 3 },
  )
}

/** A small picture in a gold frame, on the back wall. */
export function picture(
  mesh: Mesh,
  [x, y]: [number, number],
  [wide, high]: [number, number],
) {
  const sheet = (
    tone: Paint,
    inset: number,
    from: Point,
    up = high - 2 * inset,
  ) =>
    paint(mesh, tone, (m) =>
      flat(m, from, [
        [wide - 2 * inset, 0, 0],
        [0, up, 0],
      ]),
    )
  sheet('gold', 0, [x, y, BACK + 1.6])
  sheet('cream', 0.9, [x + 0.9, y + 0.9, BACK + 1.8])
  sheet('green', 0.9, [x + 0.9, y + 0.9, BACK + 2], high * 0.32)
}

/** A lit window with a cross in it, from its lower corner along the wall. */
export function window_(
  mesh: Mesh,
  from: Point,
  along: Point,
  high: number,
  tone: Paint = 'beam',
) {
  const long = Math.hypot(along[0], along[2])
  const [dx, dz] = [along[0] / long, along[2] / long]
  const sheet = (
    colour: Paint,
    l: number,
    b: number,
    r: number,
    t: number,
    out: number,
    bright?: number,
  ) =>
    paint(
      mesh,
      colour,
      (m) =>
        flat(
          m,
          [
            from[0] + dx * l - dz * out,
            from[1] + b,
            from[2] + dz * l + dx * out,
          ],
          [
            [dx * (r - l), 0, dz * (r - l)],
            [0, t - b, 0],
          ],
        ),
      { bright },
    )
  const half = 0.55
  sheet(tone, -1.3, -1.3, long + 1.3, high + 1.3, 0)
  for (const [l, r] of [
    [0, long / 2 - half],
    [long / 2 + half, long],
  ])
    for (const [b, t] of [
      [0, high / 2 - half],
      [high / 2 + half, high],
    ])
      sheet('pane', l, b, r, t, 0.2, 3.2)
}

function firewood(mesh: Mesh) {
  for (const [x, y] of [
    [0, 0],
    [3.7, 0],
    [7.4, 0],
    [1.9, 3.2],
    [5.6, 3.2],
    [3.7, 6.4],
  ]) {
    const at: Point = [-33.5 + x, FLOOR + 1.9 + y, FRONT - 2.5]
    paint(mesh, 'log0', (m) => tube(m, [[at[0], at[1], at[2] - 6], at], 1.9, 8))
    paint(mesh, 'cream', (m) =>
      m.grid(8, 1, (u, v) => {
        const a = u * Math.PI * 2
        return [
          [
            at[0] + Math.sin(a) * 1.6 * v,
            at[1] + Math.cos(a) * 1.6 * v,
            at[2] + 0.1,
          ],
          [0, 0, 1],
          0,
          0,
          1 - 0.4 * v,
        ]
      }),
    )
  }
}
