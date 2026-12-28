import { describe, expect, it } from 'vitest'
import { buildBookcase } from '../../scene/bookcase'
import { cameraOf, rayOf, eyeAt, SEES } from '../../scene/eyes'
import type { Renderer } from '../../scene/renderer'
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
const least = leastOf([across, down], 0)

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

describe.each([
  [393, 852],
  [360, 640],
  [852, 393],
  [820, 1180],
  [1280, 720],
  [1470, 830],
  [2560, 1300],
])('on a screen of %i x %i', (width, height) => {
  const eye = eyeAt(width, height)
  const solid = () => {}
  const room = buildBookcase({
    width,
    height,
    eye,
    solid,
  } as unknown as Renderer)
  const { k, end, crown, foot } = room
  const seen = usualOf(room, { width, height, eye })
  const ways: [Edges, Edges] = [
    {
      ...{ from: width / 2, sight: width },
      usual: [seen.left, seen.right],
      whole: [-end, end],
    },
    {
      ...{ from: height / 2, sight: height },
      usual: [-seen.top, -seen.foot],
      whole: [-crown, -foot],
    },
  ]

  it('there is wood wherever one looks, on a device that draws no room', () => {
    const least = leastOf(ways)
    expect(least).toBeGreaterThan(0.8)
    for (let size = 2; size >= least; size -= 0.02)
      for (const way of ways) {
        const [first, last] = rangeOf(way, size).wall
        // Past its end it gives a little.
        const sight = way.sight / 2 + 46
        expect((first - sight) / size).toBeGreaterThan(way.whole[0])
        expect((last + sight) / size).toBeLessThan(way.whole[1])
      }
  })

  it('the board goes on up to the edge of the screen', () => {
    for (const hung of [0.28, 0.35, 0.5])
      for (let size = 1; size > 0.2; size *= 0.95) {
        const corner = end * hung + 330 * k
        const plan = {
          ...{ k, corner, size: hung, floor: -1200, ceiling: 700 },
        } as Plan
        const x = rangeOf(ways[0], size).wall[1] / size
        const { at, ...aim } = atShelf(
          { x, y: -390, far: 1 / size },
          { height, eye },
          plan,
        )
        const screen = { width, height, eye, ...aim }
        const [aside] = roomMoved(eyesFor(at, eye), eye, hung)
        const [right] = rayOf(screen, [width, height / 2])
        /** How far ahead the front of its frame is there, which has to be in what is
         * drawn. */
        const ahead = (corner - 45 * k + aside) / right
        const camera = cameraOf(screen, SEES.room)
        const [deep, on] = [2, 3].map(
          (i) => camera[8 + i] * (eye - ahead) + camera[12 + i],
        )
        expect(on).toBeCloseTo(ahead, 1)
        expect(deep / on, `${size} times as large`).toBeGreaterThan(-1)
      }
  })
})
