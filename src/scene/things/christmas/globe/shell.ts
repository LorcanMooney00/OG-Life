import type { Mesh, Point } from '../../../geometry'
import { chance } from '../fir'
import type { Paint } from './colours'
import { bar, box, flat, paint } from './forms'
import {
  BACK,
  EAVE,
  FLOOR,
  FRONT,
  HEARTH,
  LOFT,
  OUTER,
  RIDGE,
  ROOF_BACK,
  ROOF_FRONT,
  SLOPE,
  under,
  WIDE,
} from './plan'

const LOG = 4.2
/** How light gets to a log from its lower to its upper edge. */
const round = [0.3, 1, 0.45]

/** Logs one above the other, from \`low\` up. \`line\` is where each begins and
 * ends at a height, and \`out\` is which way the wall faces. */
function logs(
  mesh: Mesh,
  {
    low,
    high,
    cells,
    out,
  }: { low: number; high: number; cells: number; out: Point },
  line: (y: number) => [Point, Point],
) {
  const count = Math.round((high - low) / LOG)
  for (let i = 0; i < count; i++) {
    const tone: Paint = chance(i, high) > 0.45 ? 'log1' : 'log0'
    paint(mesh, tone, (m) =>
      m.grid(cells, 2, (u, v) => {
        const y = low + ((i + v) * (high - low)) / count
        const [a, b] = line(y)
        const bulge = v === 0.5 ? 0.9 : 0
        const spot = a.map((n, k) => n + (b[k] - n) * u + out[k] * bulge)
        const lean = (v - 0.5) * 1.3
        const facing: Point = [out[0], lean, out[2]]
        return [spot as Point, facing, 0, 0, round[v * 2]]
      }),
    )
  }
}

/** The walls, the floor and what is overhead of the room below. */
export function below(mesh: Mesh) {
  const [low, high] = [FLOOR, 0]
  const back = { low, high, out: [0, 0, 1] as Point }
  const [l, r] = [HEARTH - 13, HEARTH + 13]
  logs(mesh, { ...back, cells: 9 }, (y) => [
    [-WIDE, y, BACK],
    [l, y, BACK],
  ])
  logs(mesh, { ...back, cells: 6 }, (y) => [
    [r, y, BACK],
    [WIDE, y, BACK],
  ])
  logs(mesh, { low, high, cells: 8, out: [1, 0, 0] }, (y) => [
    [-WIDE, y, FRONT],
    [-WIDE, y, BACK],
  ])
  logs(mesh, { low, high, cells: 3, out: [-1, 0, 0] }, (y) => [
    [WIDE, y, BACK],
    [WIDE, y, FRONT],
  ])
  // Boards from side to side.
  const deep = (FRONT - BACK) / 10
  for (let i = 0; i < 10; i++)
    paint(mesh, i % 2 ? 'board0' : 'board1', (m) =>
      flat(
        m,
        [-WIDE, FLOOR, BACK + (i + 1) * deep],
        [
          [2 * WIDE, 0, 0],
          [0, 0, -deep],
        ],
        [22, 1],
      ),
    )
  paint(mesh, 'board1', (m) =>
    flat(
      m,
      [-WIDE, 0, BACK],
      [
        [2 * WIDE, 0, 0],
        [0, 0, FRONT - BACK],
      ],
      [12, 5],
    ),
  )
}

/** The gable, the roof seen from inside, and the floor of the room above. */
export function above(mesh: Mesh) {
  const wide = (y: number) => Math.min(WIDE, (RIDGE - y) / SLOPE)
  logs(mesh, { low: LOFT, high: RIDGE - 1, cells: 9, out: [0, 0, 1] }, (y) => [
    [-wide(y), y, BACK],
    [wide(y), y, BACK],
  ])
  for (const side of [-1, 1]) {
    const x = side * WIDE
    paint(mesh, 'log0', (m) =>
      flat(
        m,
        [x, LOFT, side < 0 ? FRONT : BACK],
        [
          [0, 0, side * (FRONT - BACK)],
          [0, under(x) - LOFT, 0],
        ],
        [5, 2],
      ),
    )
    paint(mesh, 'board1', (m) =>
      flat(
        m,
        side < 0 ? [x, under(x), ROOF_FRONT] : [0, RIDGE, ROOF_FRONT],
        [
          [0, 0, BACK - ROOF_FRONT],
          side < 0 ? [WIDE, RIDGE - under(x), 0] : [WIDE, under(x) - RIDGE, 0],
        ],
        [6, 6],
      ),
    )
    // Rafters under it.
    for (const z of [-18, -8, 2])
      paint(mesh, 'beam', (m) =>
        bar(m, [x, under(x) - 1, z], [0, RIDGE - 1, z], 1.8),
      )
  }
  paint(mesh, 'board0', (m) =>
    flat(
      m,
      [-WIDE, LOFT, FRONT],
      [
        [2 * WIDE, 0, 0],
        [0, 0, BACK - FRONT],
      ],
      [16, 5],
    ),
  )
}

/** What of its posts and beams is seen from outside, and the wall at the right. */
export function frame(mesh: Mesh) {
  const beam = (from: Point, to: Point) =>
    paint(mesh, 'beam', (m) => box(m, from, to))
  for (const side of [-1, 1]) {
    const x = side * (OUTER - 1.5)
    beam([x - 2, FLOOR - 4, FRONT - 2], [x + 2, under(x) - 1, FRONT + 1.6])
    paint(mesh, 'beam', (m) =>
      bar(m, [side * 35, -9, FRONT], [side * 27, -1, FRONT], 1.8),
    )
  }
  beam([-OUTER, -0.8, FRONT - 2], [OUTER, LOFT, FRONT + 1.2])
  // Holds up the ridge.
  beam([-1.3, 30, FRONT], [1.3, RIDGE, FRONT + 2.6])
  beam([-17, 29, FRONT], [17, 31.6, FRONT + 2.2])
  // The floor runs on a little in front of the cabin.
  paint(mesh, 'board0', (m) =>
    flat(
      m,
      [-OUTER - 1, FLOOR, 21],
      [
        [2 * OUTER + 2, 0, 0],
        [0, 0, FRONT - 21],
      ],
      [24, 1],
    ),
  )
  paint(mesh, 'beam', (m) =>
    flat(
      m,
      [-OUTER - 1, FLOOR - 4, 21],
      [
        [2 * OUTER + 2, 0, 0],
        [0, 4, 0],
      ],
      [24, 1],
    ),
  )
  logs(
    mesh,
    { low: FLOOR - 4, high: under(OUTER) + 1, cells: 5, out: [1, 0, 0] },
    (y) => [
      [OUTER, y, FRONT],
      [OUTER, y, BACK],
    ],
  )
  // The boards along the edge of the roof.
  for (const side of [-1, 1]) {
    const [out, drop] = [side * EAVE, RIDGE - SLOPE * EAVE]
    paint(mesh, 'beam', (m) => {
      const way: Point = [out, drop - RIDGE, 0]
      const back: Point = [-out, RIDGE - drop, 0]
      const start: Point =
        side > 0 ? [0, RIDGE - 1.6, ROOF_FRONT] : [out, drop - 1.6, ROOF_FRONT]
      flat(
        m,
        start,
        [side > 0 ? way : back, [0, 4.8, 0]],
        [8, 1],
        (_, v) => 0.8 + 0.4 * v,
      )
      // Its lower side, which the light from inside falls on.
      const z = ROOF_FRONT - 4
      flat(
        m,
        side > 0 ? [out, drop - 1.6, z] : [0, RIDGE - 1.6, z],
        [side > 0 ? back : [out, drop - RIDGE, 0], [0, 0, 4]],
        [8, 1],
      )
    })
  }
  // The end of the roof on the right.
  paint(mesh, 'beam', (m) =>
    flat(
      m,
      [EAVE, RIDGE - SLOPE * EAVE - 1.6, ROOF_FRONT],
      [
        [0, 0, ROOF_BACK - ROOF_FRONT],
        [0, 4, 0],
      ],
      [4, 1],
    ),
  )
}
