import type { Brush } from './brush'
import type { Spot } from './path'
import { strokes } from './strokes'

const under: Spot[] = [
  [236, 400],
  [360, 350],
  [640, 262],
  [640, 400],
]
/** The one that one stands on, and a little of the next. */
const ground = `
  38 #5f5840 .3  212,402 330,356 430,314 640,262
  42 #474a38 .3  262,408 400,358 640,290
  46 #383d33 .3  330,412 440,380 640,326
  9 #b58a52 .5  236,390 338,344 440,302
  26 #5c5540 .3  -20,384 40,380 104,400
`
const grasses = [
  ...['#5d6a3e', '#76793f', '#4a5637'],
  ...['#99894a', '#3f4a34', '#bba05a'],
]
/** A few late flowers in it. */
const flowers: Spot[] = [
  ...([
    [328, 352],
    [341, 345],
    [396, 331],
    [404, 338],
  ] as Spot[]),
  ...([
    [452, 320],
    [466, 309],
    [40, 372],
  ] as Spot[]),
]

export function dune(brush: Brush) {
  brush.wash(under, '#454637')
  strokes(brush, ground)
  for (let i = 0; i < 90; i++) {
    const isNext = i % 8 === 0
    const x = isNext ? 86 * brush.chance() : 250 + 270 * brush.chance() ** 0.8
    const top = isNext ? 376 : 392 - 0.4 * (x - 230)
    const foot: Spot = [x, top + (isNext ? 14 : 80) * brush.chance()]
    const blade: Spot = [brush.about(9) - 8, -20 - 26 * brush.chance()]
    brush.flick(foot, blade, 2.4 + 2 * brush.chance(), brush.one(grasses))
  }
  for (const at of flowers) brush.flick(at, [4, -2], 5, '#cf6f58')
}
