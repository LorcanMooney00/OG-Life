import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { buildBookcase } from '../bookcase'
import { beside } from '../bookcase/beside'
import { POST, UPRIGHT } from '../bookcase/joinery'
import { seenAt, STRAIGHT_AHEAD, eyeAt } from '../eyes'
import { place, type Point } from '../geometry'
import type { Picture } from '../item'
import type { Renderer } from '../renderer'
import { drawNothing } from '../things/drawNothing'
import { Things } from '../things/things'
import { ROOM } from './drift'
import { partOf } from './pane'

const LAPTOP = [1470, 830] as const
const PHONE = [393, 852] as const
/** How large the globe is, how high its middle is, and how far back. */
const [SIZE, HIGH, BACK] = [1.36, 135, 145]

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 20) })
  drawNothing()
})
afterEach(() => void vi.useRealTimers())

function setUp([width, height]: readonly [number, number]) {
  const eye = eyeAt(width, height)
  const renderer = {
    ...{ ...STRAIGHT_AHEAD, width, height, eye },
    ...{ solid: () => {}, picture: () => ({}) },
    saved: (name: string) => name,
  } as unknown as Renderer
  const room = buildBookcase(renderer)
  const { k, rows, side } = room
  const things = new Things(renderer, {} as Picture)
  things.arrange(room)
  while (things.prepare());
  /** What there is of the globe for somebody who looks at it from so many degrees to the
   * left of it, and what there would be if nothing stood before it. */
  function from(degrees: number) {
    renderer.turned = (degrees / 180) * Math.PI
    const [far, sin, cos] = [
      ...[2.6 * eye, Math.sin(renderer.turned), Math.cos(renderer.turned)],
    ]
    const moved: Point = [
      sin * far - side,
      -rows[1].y - HIGH * k,
      eye - cos * far + BACK * k,
    ]
    things.items(place(moved), {} as Picture, true)
    const { ball } = things
    return {
      part: ball && partOf(ball, renderer, 1),
      whole: ball && partOf({ model: ball.model }, renderer, 1)!,
      /** Where on the screen an edge of the shelves is. */
      seen: ([x, z]: number[]) =>
        seenAt(renderer, [x + moved[0], 0, z + moved[2]]).left,
    }
  }
  return { from, room }
}

it.each([LAPTOP, PHONE, [820, 1180], [2560, 1300]] as const)(
  'has what may stand before the globe on either side of it, on %i by %i',
  (width, height) => {
    const { room } = setUp([width, height])
    const { k, side } = room
    const [left, right] = beside(room, side)
    expect(left[0]).toBeLessThan(side - ROOM * SIZE * k)
    expect(right[0]).toBeGreaterThan(side + ROOM * SIZE * k)
  },
)

it.each([
  ['straight ahead', 0, 0],
  ['far to the side', 0.5, 1100],
  ['far to the side, for whoever looks another way', 1.2, -1300],
])('has room for all of a globe that is %s', (_, turned, across) => {
  const [width, height, size] = [1470, 830, 170]
  const screen = {
    ...{ ...STRAIGHT_AHEAD, width, height, eye: eyeAt(width, height) },
    ...{ turned, lens: 0.5, aside: across / 4, low: 40 },
  }
  const { eye } = screen
  const [far, up] = [3100, 260]
  const [sin, cos] = [Math.sin(turned), Math.cos(turned)]
  const middle: Point = [
    sin * far + cos * across,
    up,
    eye - cos * far + sin * across,
  ]
  const part = partOf({ model: place(middle, size / ROOM) }, screen, 1)!
  const [lefts, tops]: number[][] = [[], []]
  for (let a = 0; a < 360; a += 1)
    for (let b = -90; b <= 90; b += 1) {
      const [round, high] = [a, b].map((n) => (n / 180) * Math.PI)
      const at: Point = [
        middle[0] + size * Math.cos(high) * Math.sin(round),
        middle[1] + size * Math.sin(high),
        middle[2] + size * Math.cos(high) * Math.cos(round),
      ]
      const { left, top } = seenAt(screen, at)
      lefts.push(left)
      tops.push(top)
    }
  const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(2)
  near(part.left, Math.min(...lefts))
  near(part.left + part.width, Math.max(...lefts))
  near(part.top, Math.min(...tops))
  near(part.top + part.height, Math.max(...tops))
})

it('makes nothing for a globe that has only its rim in a corner of the screen', () => {
  const [width, height, size] = [1470, 830, 125]
  const screen = {
    ...{ ...STRAIGHT_AHEAD, width, height, eye: eyeAt(width, height) },
  }
  const inCorner = (beside: number) => {
    const by = beside * size * Math.SQRT1_2
    const at: Point = [width / 2 + by, -height / 2 - by, 0]
    return partOf({ model: place(at, size / ROOM) }, screen, 1)
  }
  expect(inCorner(0.97)).toBeUndefined()
  const { left, top } = inCorner(0.8)!
  expect(width - left).toBeGreaterThan(40)
  expect(height - top).toBeGreaterThan(40)
})

it('snows all over the globe for whoever stands before that', () => {
  for (const screen of [LAPTOP, PHONE])
    for (const degrees of [0, 20]) {
      const { part, whole } = setUp(screen).from(degrees)
      expect(part).toEqual(whole)
    }
})

it('ends at the upright beside the globe for whoever has that before it', () => {
  const { from, room } = setUp(LAPTOP)
  const { body, k } = room
  const edge = [(body.posts[1] + POST / 2) * k, UPRIGHT * k]
  for (const degrees of [60, 70]) {
    const { part, seen, whole } = from(degrees)
    const [first, last] = [whole!.left, whole!.left + whole!.width]
    expect(seen(edge)).toBeGreaterThan(first + 5)
    expect(part!.left).toBe(Math.floor(seen(edge)))
    expect(part!.left + part!.width).toBe(last)
    expect([part!.top, part!.height]).toEqual([whole!.top, whole!.height])
  }
  // From here the upright has all of it.
  expect(from(83).part).toBe(null)
})

it('ends at the picture beside the globe where no upright is between them', () => {
  const { from, room } = setUp(PHONE)
  expect(room.body.posts).toEqual([])
  const { part, seen, whole } = from(75)
  const [edge] = beside(room, room.side)
  expect(edge[0]).toBeLessThan(room.side / 2)
  expect(part!.left).toBe(Math.floor(seen(edge)))
  expect(part!.left).toBeGreaterThan(whole!.left + 1)
})

it('ends at an upright on the right for whoever is further to the right than that', () => {
  const { from, room } = setUp([820, 1180])
  const [, edge] = beside(room, room.side)
  const { part, seen, whole } = from(-60)
  expect(part!.left).toBe(whole!.left)
  expect(part!.left + part!.width).toBe(Math.ceil(seen(edge)))
  expect(part!.width).toBeLessThan(whole!.width)
})
