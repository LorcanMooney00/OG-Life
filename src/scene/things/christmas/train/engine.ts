import { place, type Point } from '../../../geometry'
import { boiler } from './boiler'
import { spun } from './brass'
import { cab } from './cab'
import type { Stuff } from './stuff'
import { wheel } from './wheel'
import { sawn, type Outline } from './wood'
import { rubbed, straight } from './worn'

/** From where to where the board goes that all of it stands on. */
const [BACK, FRONT] = [2, 98]
/** The beam in front. */
const BEAM: [Point, Point] = [
  [FRONT, 8, -19],
  [FRONT + 6, 21, 19],
]

/** The engine, which goes to the right. The middle of its axles is at 0 across. */
export function engine(stuff: Stuff) {
  const { red, bare, brass } = stuff
  sawn(bare, [BACK, 8, -14], [FRONT, 19, 14], { round: 1.6, from: 0.13 })
  // What the boiler rests on.
  sawn(bare, [38, 18, -9], [90, 28, 9], { round: 1, from: 0.5 })
  for (const way of [-1, 1] as const) {
    wheel(stuff, [20, 17, way * 14.5], { radius: 17, way, seed: 1 })
    wheel(stuff, [55, 12, way * 14.5], { radius: 12, way, seed: 4 })
    wheel(stuff, [83, 12, way * 14.5], { radius: 12, way, seed: 7 })
  }
  boiler(stuff)
  cab(stuff)
  const [low, high] = BEAM
  sawn(red, low, high, { grain: 2, from: 0.7, cells: [1, 1, 3] })
  const [x, y, z] = high
  const ahead: Point = [1, 0, 0]
  for (const line of [
    straight([x, y, -z], [x, y, z], [0, 1, 0], ahead),
    straight([x, y, z], [x, low[1], z], [0, 0, 1], ahead),
  ])
    rubbed(bare, line, { much: 1.3, seed: 3 })
  const buffer: Outline = [
    [2.6, 0],
    [2.6, 2.6],
    [5.6, 3.4],
    [5.7, 5.4],
    [3.4, 6.8],
    [0, 7.4],
  ]
  for (const aside of [-11.5, 11.5]) {
    const to = place([x - 0.5, 14.5, aside], 1, 0, 0, -90)
    spun(brass, buffer, { to, steps: 16 })
  }
}
