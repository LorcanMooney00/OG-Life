import { place, type Point } from '../../../geometry'
import { spun } from './brass'
import { chimney, dome } from './chimney'
import type { Stuff } from './stuff'
import { turned, type Outline } from './wood'
import { round, rubbed } from './worn'

/** How high its middle is, and how thick it is. */
const MIDDLE = 42
const R = 17.5
/** Where along the engine its front is. */
const FRONT = 92

/** Lies along the engine. */
const lying = place([0, MIDDLE, 0], 1, 180, 0, -90)
/** Less light comes from below. */
const under = ([x]: Point) => 0.4 + 0.6 * Math.min(1, (R + x) / R)
const piece = { to: lying, grain: 1, open: under } as const

/** The boiler with its two hoops, and what is on it. */
export function boiler(stuff: Stuff) {
  const { green, brass } = stuff
  const barrel: Outline = [
    [R, 34],
    [R, 40],
    [R, 48],
    [R, 62],
    [R, 84],
  ]
  turned(green, barrel, {
    ...{ ...piece, from: 0.21, steps: 36 },
    // The cab keeps the light off that end of it.
    open: (at) => under(at) * (0.5 + 0.5 * Math.min(1, (at[1] - 38) / 10)),
  })
  for (const x of [47, 65]) {
    const hoop: Outline = [
      [R - 0.2, x],
      [R + 0.9, x + 1.2],
      [R - 0.2, x + 2.4],
    ]
    spun(brass, hoop, { to: lying, steps: 36 })
  }
  front(stuff)
  dome(stuff, 57)
  chimney(stuff, 78)
}

/** A ring of red wood that is worn around its edge, and in it a door with a knob. */
function front({ red, green, bare, brass }: Stuff) {
  const end: Outline = [
    [R, FRONT - 10],
    [R + 1.6, FRONT - 9],
    [R + 2, FRONT - 8],
    [R + 2, FRONT - 2],
    [R + 1, FRONT - 0.4],
    [R - 1.6, FRONT],
    [R - 2.4, FRONT - 1],
  ]
  turned(red, end, { ...piece, from: 0.62, steps: 36 })
  const brow = round(
    [FRONT - 0.4, MIDDLE, 0],
    R + 1.9,
    [
      [0, 0, 1],
      [0, 1, 0],
    ],
    [1, 0, 0],
  )
  rubbed(bare, brow, { much: 1.3, seed: 8 })
  const ring: Outline = [
    [R - 2.2, FRONT - 1],
    [R - 3.3, FRONT + 0.8],
    [R - 4.8, FRONT - 0.4],
  ]
  spun(brass, ring, { to: lying, steps: 32 })
  const door: Outline = [
    [R - 4.6, FRONT - 0.4],
    [R - 6, FRONT + 1],
    [R - 10, FRONT + 2.6],
    [0, FRONT + 3.2],
  ]
  turned(green, door, { ...piece, open: () => 0.6, from: 0.9, steps: 32 })
  const knob: Outline = [
    [2.4, FRONT + 2.6],
    [2.4, FRONT + 4.4],
    [4, FRONT + 5.4],
    [4.2, FRONT + 6.8],
    [3, FRONT + 8.2],
    [0, FRONT + 8.8],
  ]
  spun(brass, knob, { to: lying, steps: 12 })
}
