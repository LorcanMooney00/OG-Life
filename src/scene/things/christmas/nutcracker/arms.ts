import { place, type Matrix, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { turned, under, type Outline } from './turned'
import { worn } from './wear'

/** Where an arm hangs from, and how far it is from his side. */
const SHOULDER: Point = [38.5, 187, -1]
const LEAN = 4

/** From the shoulder down: the sleeve, its cuff, and a hand in a white glove. */
const sleeve: Outline = [
  [8.6, -58],
  [8.4, -46],
  [8.8, -30],
  [10.2, -12],
  [10.8, 0],
  [9.4, 6],
  [6, 10],
  [0, 11.6],
]
const cuff: Outline = [
  [7, -70.6],
  [10, -70.8],
  [10.7, -69.6],
  [10.2, -57],
  [8.6, -56],
]
const hand: Outline = [
  [0, -88],
  [2.6, -87.6],
  [5, -86],
  [6.7, -83],
  [7.2, -79],
  [6.7, -74.6],
  [5.8, -69],
]
const thumb: Outline = [
  [0, -5],
  [1.6, -4.5],
  [2.6, -2.6],
  [2.6, 0.4],
  [1.8, 4],
  [0, 5],
]

/** Draws the same on both of his arms, for which `side` is -1 or 1. */
export function onArms(mesh: Mesh, draw: (arm: Mesh, side: number) => void) {
  const [x, y, z] = SHOULDER
  for (const side of [-1, 1]) {
    const to: Matrix = place([side * x, y, z], 1, 0, 0, side * LEAN)
    add(mesh, (arm) => draw(arm, side), { to })
  }
}

/** Both of them, straight down as a soldier stands. */
export function arms(mesh: Mesh) {
  onArms(mesh, (arm, side) => {
    turned(arm, sleeve, {
      tone: 'ruby',
      steps: 16,
      open: (_, y) => under(y, -4),
    })
    turned(arm, cuff, { tone: 1, steps: 16 })
    worn(arm, { at: [10.7, -69.8], faces: -0.3 }, [
      [-0.5 * side, 2.6, 0.45],
      [0.3 * side, 1, 0.6],
    ])
    turned(arm, hand, {
      tone: 'snow1',
      steps: 14,
      open: (_, y) => under(y, -69),
    })
    turned(arm, thumb, {
      ...{ tone: 'snow1', steps: 10, round: Math.PI },
      to: place([side * -3.4, -76, 6], 1, 0, 14, side * 16),
    })
  })
}
