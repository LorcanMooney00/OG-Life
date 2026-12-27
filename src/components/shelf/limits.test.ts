import { describe, expect, it } from 'vitest'
import { cameraOf, rayOf } from '../../scene/eyes'
import { eyeAt, SEES } from '../../scene/renderer'
import type { Plan } from '../../scene/room/plan'
import { roomMoved } from '../../scene/size'
import { usualOf } from '../../scene/view'
import { atShelf, eyesFor } from '../../scene/walk'
import { screen, shelves, whole } from './fakes/fakeShelf'
import { leastOf, rangeOf, type Edges } from './limits'

const usual = usualOf(shelves, screen)
const across: Edges = {
  ...{ from: screen.width / 2, sight: screen.width },
  usual: [usual.left, usual.right],
  whole: [whole.left, whole.right],
}
const down: Edges = {
  ...{ from: screen.height / 2, sight: screen.height },
  usual: [-usual.top, -usual.foot],
  whole: [-whole.top, -whole.foot],
}
const least = leastOf([across, down])

describe.each([
  ['across', across],
  ['down', down],
])('%s', (_, way) => {
  const { sight, usual, whole } = way
  it('goes on for as long as there is more than one sees from the usual places', () => {
    for (const size of [0.82, 1, 1.4, 2]) {
      const { board, wall } = rangeOf(way, size)
      const ends = [size * usual[0] + sight / 2, size * usual[1] - sight / 2]
      // At the usual size away from the books that is exactly one place at either end.
      const [first, last] = ends.sort((a, b) => a - b)
      expect(wall[0]).toBeCloseTo(first)
      expect(wall[1]).toBeCloseTo(last)
      expect(board).toEqual(wall)
    }
  })
  it('has all of the bookcase on the screen, and lets some of that go by', () => {
    const { board, wall } = rangeOf(way, least)
    const [from, to] = whole.map((n) => n * least)
    for (const at of board) {
      expect(from - at).toBeGreaterThanOrEqual(-sight / 2 - 1e-6)
      expect(to - at).toBeLessThanOrEqual(sight / 2 + 1e-6)
    }
    // As far as a third of the screen.
    expect(to - wall[0]).toBeGreaterThan(sight * 0.6)
    expect(sight / 2 - (from - wall[0])).toBeCloseTo(0.3 * sight)
    expect(sight / 2 + (to - wall[1])).toBeCloseTo(0.3 * sight)
  })
  it('never jumps while it gets larger or smaller', () => {
    let was = rangeOf(way, 2)
    for (let size = 2; size >= least; size *= 0.995) {
      const is = rangeOf(way, size)
      for (const i of [0, 1]) {
        expect(Math.abs(is.wall[i] - was.wall[i])).toBeLessThan(0.02 * sight)
        expect(Math.abs(is.board[i] - was.board[i])).toBeLessThan(0.02 * sight)
      }
      expect(is.wall[0]).toBeLessThanOrEqual(is.board[0])
      expect(is.board[0]).toBeLessThanOrEqual(is.board[1] + 1e-9)
      expect(is.board[1]).toBeLessThanOrEqual(is.wall[1])
      was = is
    }
  })
})

it('is as small as all of the bookcase, with some of the wall around it', () => {
  const wide = (least * (whole.right - whole.left)) / screen.width
  const high = (least * (whole.top - whole.foot)) / screen.height
  expect(Math.max(wide / 0.8, high / 0.7)).toBeCloseTo(1)
})
it('gets smaller where one sees the board beside it then', () => {
  const half = (0.5 * screen.height) / (whole.top - whole.foot)
  expect(leastOf([across, down], (least + half) / 2)).toBeCloseTo(
    (least + half) / 2,
  )
  // One sees it already, or would have the bookcase too small for it.
  expect(leastOf([across, down], least * 1.2)).toBe(least)
  expect(leastOf([across, down], half * 0.9)).toBe(least)
})

/** How far from the corner the front of the board and its frame are, for a `k` of 1. */
const HUNG = 45
it.each([
  { width: 1470, height: 830, k: 1.04, end: 1633, across: 535, back: 460 },
  { width: 1280, height: 720, k: 0.86, end: 1393, across: 445, back: 401 },
  { width: 2560, height: 1300, k: 1.63, end: 2714, across: 839, back: 801 },
  { width: 852, height: 393, k: 0.49, end: 911, across: 293, back: 267 },
  { width: 393, height: 852, k: 1.06, end: 730, across: 340, back: 430 },
])(
  'has the board in sight up to the edge of a screen of $width x $height',
  ({ width, height, k, end, across, back }) => {
    const eye = eyeAt(width, height)
    const rows = shelves.rows
    const usual = usualOf({ across, back, rows }, { width, height, eye })
    const way: Edges = {
      ...{ from: width / 2, sight: width },
      usual: [usual.left, usual.right],
      whole: [-end, end],
    }
    for (const hung of [0.28, 0.35, 0.5])
      for (let size = 1; size > 0.2; size *= 0.95) {
        const corner = end * hung + 330 * k
        const plan = {
          ...{ k, corner, size: hung, floor: -1200, ceiling: 700 },
        } as Plan
        const seen = { x: rangeOf(way, size).wall[1] / size, y: -390 }
        const { at, ...aim } = atShelf(
          { ...seen, far: 1 / size },
          { height, eye },
          plan,
        )
        const screen = { width, height, eye, ...aim }
        const [aside] = roomMoved(eyesFor(at, eye), eye, hung)
        const [right] = rayOf(screen, [width, height / 2])
        /** How far ahead the board is there, which has to be in what is drawn. */
        const ahead = (corner - HUNG * k + aside) / right
        const camera = cameraOf(screen, SEES.room)
        const [deep, on] = [2, 3].map(
          (i) => camera[8 + i] * (eye - ahead) + camera[12 + i],
        )
        expect(on).toBeCloseTo(ahead)
        expect(deep / on, `${size} times as large`).toBeGreaterThan(-1)
      }
  },
)
