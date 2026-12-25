import type { Tone } from '../bricks/palette'
import { Mesh, place, type Point } from '../geometry'
import { BRASS, BRICK } from '../shaders'
import { add, type Part } from './shapes'

type Outline = [number, number][]
type Brush = {
  from: Point
  to: Point
  handle: Tone
  tip: Tone
  /** How thick it is. */
  size: number
}
const brushes: Brush[] = [
  {
    ...{ from: [10, 12, -6], to: [-46, 168, -20] },
    ...{ handle: 'gold0', tip: 'bark1', size: 1.5 },
  },
  {
    ...{ from: [4, 12, -10], to: [-12, 198, -24] },
    ...{ handle: 'hide1', tip: 'cream', size: 1.25 },
  },
  {
    ...{ from: [-6, 12, -8], to: [24, 182, -16] },
    ...{ handle: 'wood0', tip: 'lake1', size: 1.6 },
  },
  {
    ...{ from: [-12, 12, 4], to: [54, 156, 0] },
    ...{ handle: 'garnet', tip: 'bark0', size: 1.2 },
  },
  {
    ...{ from: [6, 12, 8], to: [-26, 144, 14] },
    ...{ handle: 'lake0', tip: 'gold1', size: 1.05 },
  },
  {
    ...{ from: [-4, 12, 10], to: [16, 150, 16] },
    ...{ handle: 'wood1', tip: 'dusk2', size: 1.1 },
  },
]

/** A jar of paintbrushes, with two little pots of paint. */
export function paintbrushes(): Part[] {
  const all = new Mesh()
  const brass = new Mesh()
  const spin = (mesh: Mesh, outline: Outline, at: Point, tone?: Tone) =>
    add(mesh, (m) => m.lathe(outline, ...at, 40), { tone })
  const middle: Point = [0, 0, 0]
  // Dipped in glaze, but for its foot.
  spin(
    all,
    [
      [0, 0],
      [38, 0],
      [42, 5],
      [43, 30],
      [43, 30],
    ],
    middle,
    'dawn3',
  )
  spin(
    all,
    [
      ...([
        [43.6, 28],
        [44, 31],
        [44, 70],
        [41, 88],
        [41, 88],
      ] as Outline),
      ...([
        [43, 94],
        [41, 97],
        [37, 95],
        [37, 86],
        [37, 50],
      ] as Outline),
    ],
    middle,
    'glaze1',
  )
  spin(
    all,
    [
      [38, 60],
      [0, 60],
    ],
    middle,
    'hide0',
  )

  for (const { from, to, handle, tip, size } of brushes) {
    const [x, y, z] = to.map((n, axis) => n - from[axis])
    const long = Math.hypot(x, y, z)
    const turnZ = (Math.atan2(-x, y) * 180) / Math.PI
    const lean = place(from, 1, 0, (Math.asin(z / long) * 180) / Math.PI, turnZ)
    const part = (mesh: Mesh, outline: Outline, tone?: Tone) =>
      add(
        mesh,
        (m) =>
          m.lathe(
            outline.map(([r, h]) => [r * size, h]),
            0,
            0,
            0,
            14,
          ),
        { tone, to: lean },
      )
    part(
      all,
      [
        [2, 0],
        [3.4, long * 0.6],
        [2.7, long],
      ],
      handle,
    )
    part(brass, [
      [2.9, long - 1],
      [3.4, long + 3],
      [4.2, long + 17],
    ])
    const hair: Outline = [
      [4, 16],
      [5.4, 25],
      [4.6, 36],
      [2, 46],
      [0, 50],
    ]
    part(
      all,
      hair.map(([r, h]) => [r, long + h]),
      tip,
    )
  }
  for (const [at, paint] of [
    [[72, 0, 34], 3],
    [[106, 0, 8], 'ruby'],
  ] as [Point, Tone][]) {
    spin(
      all,
      [
        [0, 0],
        [17, 0],
        [18, 2],
        [18, 21],
        [16, 23],
        [15, 21],
      ],
      at,
      'cream',
    )
    spin(
      all,
      [
        [15.5, 20],
        [0, 20],
      ],
      at,
      paint,
    )
  }
  return [
    { mesh: all, kind: BRICK, art: 'tones' },
    { mesh: brass, kind: BRASS, colour: '#d8c8b4' },
  ]
}
