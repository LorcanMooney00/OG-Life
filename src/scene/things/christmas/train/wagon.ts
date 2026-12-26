import { place, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { spun } from './brass'
import { heart } from './heart'
import { present } from './present'
import type { Stuff } from './stuff'
import { wheel } from './wheel'
import { sawn, type Outline } from './wood'
import { rubbed, straight } from './worn'

const [BACK, FRONT] = [-90, -19]
const FLOOR = 19
const TOP = 36
const HALF = 18
const THICK = 3.6

/** The wagon behind it: a box without a lid, with presents in it. */
export function wagon(stuff: Stuff) {
  const { green, bare, brass, tones } = stuff
  sawn(bare, [BACK + 2, 8, -14], [FRONT - 2, FLOOR, 14], {
    ...{ round: 1.6, from: 0.71 },
  })
  for (const way of [-1, 1] as const) {
    wheel(stuff, [BACK + 17, 12, way * 14.5], { radius: 12, way, seed: 11 })
    wheel(stuff, [FRONT - 17, 12, way * 14.5], { radius: 12, way, seed: 14 })
  }
  // Between it and the engine.
  const rod: Outline = [
    [1.4, 0],
    [1.4, 26],
  ]
  spun(brass, rod, { to: place([FRONT - 3, 13, 0], 1, 0, 0, -90), steps: 8 })
  const walls: [Point, Point][] = [
    [
      [BACK, FLOOR, HALF - THICK],
      [FRONT, TOP, HALF],
    ],
    [
      [BACK, FLOOR, -HALF],
      [FRONT, TOP, THICK - HALF],
    ],
    [
      [BACK + 0.4, FLOOR, 1 - HALF],
      [BACK + THICK, TOP - 0.6, HALF - 1],
    ],
    [
      [FRONT - THICK, FLOOR, 1 - HALF],
      [FRONT - 0.4, TOP - 0.6, HALF - 1],
    ],
  ]
  walls.forEach(([low, high], i) =>
    sawn(green, low, high, {
      ...{ grain: i < 2 ? 0 : 2, from: 0.17 + i * 0.29 },
      cells: i < 2 ? [3, 1, 1] : [1, 1, 2],
    }),
  )
  rubbed(
    bare,
    straight([BACK, TOP, HALF], [FRONT, TOP, HALF], [0, 1, 0], [0, 0, 1]),
    { much: 1.3, seed: 2 },
  )
  for (const [x, way] of [
    [BACK, -1],
    [FRONT, 1],
  ])
    rubbed(
      bare,
      straight([x, TOP, HALF], [x, FLOOR, HALF], [way, 0, 0], [0, 0, 1]),
      { much: 1.3, seed: 5 + way },
    )
  add(tones, (m) => heart(m, [(BACK + FRONT) / 2, 27.2, HALF + 0.3], 5), {
    tone: 'satin0',
  })
  load(tones)
}

/** Two presents for under the tree. */
function load(mesh: Mesh) {
  present(mesh, [28, 40, 25], {
    ...{ paper: 'dawn1', silk: ['ruby', 'garnet'], dotted: 'ruby' },
    to: place([FRONT - 20, FLOOR, 0], 1, -8),
  })
  present(mesh, [27, 31, 26], {
    ...{ paper: 'ruby', silk: ['satin0', 'satin1'] },
    to: place([BACK + 20, FLOOR, -1], 1, 10),
  })
}
