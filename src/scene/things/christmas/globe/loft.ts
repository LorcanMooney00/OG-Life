import type { Mesh, Point } from '../../../geometry'
import { block } from '../block'
import { chance } from '../fir'
import type { Paint } from './colours'
import { bar, box, paint } from './forms'
import { BACK, FRONT, LOFT } from './plan'
import { picture, window_ } from './room'

const books: Paint[] = [
  'red1',
  'green',
  'blue',
  'gold',
  'red0',
  'cream',
  'blue',
  'red2',
]
/** The window upstairs, whose light falls into the room. */
export const PANE: Point = [-4.5, 17.5, BACK]

/** What stands in the room under the roof. */
export function loft(mesh: Mesh) {
  bookcase(mesh)
  window_(mesh, [PANE[0] - 5, PANE[1] - 6, BACK + 1.2], [10, 0, 0], 12)
  picture(mesh, [7, 17], [8, 6.5])
  bed(mesh)
  // A railing in front of the bed.
  const z = FRONT - 1.5
  for (let i = 0; i <= 9; i++)
    paint(mesh, 'board0', (m) =>
      bar(
        m,
        [4 + i * 3.2, LOFT, z],
        [4 + i * 3.2, LOFT + 7.4, z],
        i % 9 ? 0.8 : 1.6,
      ),
    )
  paint(mesh, 'board0', (m) =>
    bar(m, [3.4, LOFT + 7.6, z], [33.4, LOFT + 7.6, z], 1.5),
  )
}

function bookcase(mesh: Mesh) {
  const [l, r, back] = [-31, -12, BACK + 1]
  const front = back + 6
  const wood = (from: Point, to: Point) =>
    paint(mesh, 'board0', (m) => box(m, from, to))
  paint(mesh, 'dark', (m) =>
    box(m, [l, LOFT, back], [r, LOFT + 13, back + 0.4]),
  )
  for (const x of [l, r - 1.1])
    wood([x, LOFT, back], [x + 1.1, LOFT + 13.4, front])
  for (const y of [0, 6.2, 12.6])
    wood([l, LOFT + y, back], [r, LOFT + y + 0.9, front])
  for (const [row, y] of [0.9, 7.1].entries()) {
    let x = l + 1.4
    for (let i = 0; x < r - 3; i++) {
      const n = row * 20 + i
      const wide = 1.3 + 0.9 * chance(n, 3)
      const high = 3.6 + 1.4 * chance(n, 4)
      // Some room between them, where one is out.
      if (chance(n, 6) > 0.12)
        paint(mesh, books[Math.floor(chance(n, 5) * books.length)], (m) =>
          box(
            m,
            [x, LOFT + y, back + 1],
            [x + wide - 0.25, LOFT + y + high, front - 0.8],
          ),
        )
      x += wide
    }
  }
}

function bed(mesh: Mesh) {
  const [l, r, z] = [8, 32, -8]
  paint(mesh, 'board0', (m) => box(m, [l, LOFT, z - 9], [r, LOFT + 3, z + 7]))
  paint(mesh, 'cream', (m) =>
    block(m, [l + 0.5, LOFT + 2.6, z - 9], [r - 0.5, LOFT + 6, z + 7], {
      round: 1.4,
    }),
  )
  paint(mesh, 'red1', (m) =>
    block(m, [l + 8, LOFT + 2.4, z - 9.4], [r - 0.2, LOFT + 7, z + 7.6], {
      round: 1.7,
    }),
  )
  paint(mesh, 'cream', (m) =>
    block(m, [l + 1, LOFT + 5.6, z - 7], [l + 6.6, LOFT + 8.6, z + 5], {
      round: 1.4,
    }),
  )
}
