import { describe, expect, it } from 'vitest'
import { STRAIGHT_AHEAD } from './eyes'
import type { Way } from './gaze'
import type { Plan } from './room/plan'
import {
  besideBoard,
  lookedAt,
  middleOf,
  nearestTo,
  offFrom,
  seenFrom,
  seesPast,
  usualOf,
  viewFrom,
  type Shelves,
} from './view'
import { atShelf } from './walk'

const phone: Shelves = {
  ...{ across: 340, back: 430 },
  rows: [
    { y: -183, look: 0 },
    { y: -632, look: 203 },
    { y: -1114, look: 684 },
  ],
}
/** A high screen, on which one sees the first two shelves from the same place. */
const high: Shelves = {
  ...phone,
  rows: [
    { y: -183, look: 0 },
    { y: -632, look: 0 },
    { y: -1114, look: 420 },
  ],
}
const screen = { width: 393, height: 852, eye: 1960 }
const { eye } = screen
const usually = (at: Way) => ({ at, off: [0, 0], size: 1 }) as const
const places = [-1, 0, 1].flatMap((across) =>
  [0, 1, 2].map((down): Way => [across, down]),
)

describe.each([
  ['a phone', phone],
  ['a high screen', high],
])('the shelves on %s', (_, shelves) => {
  it('are seen from a usual place as they are moved for that', () => {
    for (const at of [...places, [0.3, 0.5], [-0.8, 1.7]] as Way[]) {
      const [x, y, z] = viewFrom(shelves, at)
      const seen = seenFrom(shelves, usually(at), eye)
      expect(seen.x).toBeCloseTo(-x)
      expect(seen.y).toBeCloseTo(-y)
      expect(eye * seen.far).toBeCloseTo(eye - z)
    }
  })
  it('are seen the same from anywhere, told from the nearest place', () => {
    for (const view of [
      { x: 20, y: -10, far: 1 },
      { x: -300, y: -210, far: 0.6 },
      { x: 900, y: 500, far: 4 },
      { x: -40, y: -3000, far: 1.4 },
    ]) {
      const near = nearestTo(shelves, view, eye)
      const [across, down] = near.at
      expect(Math.abs(across)).toBeLessThanOrEqual(1)
      expect(down).toBeGreaterThanOrEqual(0)
      expect(down).toBeLessThanOrEqual(2)
      for (const from of [near, offFrom(shelves, view, [1, 1], eye)]) {
        const seen = seenFrom(shelves, from, eye)
        expect(seen.x).toBeCloseTo(view.x)
        expect(seen.y).toBeCloseTo(view.y)
        expect(seen.far).toBeCloseTo(view.far)
      }
    }
  })
  it('have an end where nobody sees anything from the usual places', () => {
    const usual = usualOf(shelves, screen)
    for (const at of places) {
      const seen = seenFrom(shelves, usually(at), eye)
      expect(seesPast(usual, seen, screen)).toBe(false)
    }
    const seen = seenFrom(shelves, usually([1, 1]), eye)
    expect(seesPast(usual, { ...seen, x: seen.x + 5 }, screen)).toBe(true)
    expect(seesPast(usual, { ...seen, far: 2 }, screen)).toBe(true)
  })
})

describe('what somebody looks at', () => {
  const bays = { ...phone, side: 414, tall: 280 }
  it('is what stands there from each of the usual places', () => {
    for (const at of places) {
      const seen = seenFrom(phone, usually(at), eye)
      expect(lookedAt(bays, seen, screen)).toEqual(at)
    }
  })
  it('is what they have in the middle from closer by, or from a little further', () => {
    for (const at of places)
      for (const far of [0.5, 0.7, 1, 1.4]) {
        const seen = { ...middleOf(bays, at), far }
        expect(lookedAt(bays, seen, screen)).toEqual(at)
      }
  })
})

it('are so small that the near end of the board is in sight beside them', () => {
  const [size, wall, corner] = [0.4, -130, 1000]
  const board = { left: 1330, right: 2800, top: 90, foot: -600, front: -100 }
  const plan = {
    ...{ k: 1, size, wall, corner, board, floor: -1400, ceiling: 700 },
  } as Plan
  const mac = { width: 1470, height: 830, eye: 2096 }
  const far = 1 / besideBoard(plan, mac)
  const { at, lens, aside } = atShelf({ x: 0, y: -390, far }, mac, plan)
  // In the measure of the shelves the wall with the board is at the corner.
  const ahead = at[2] - (wall + board.left - corner) / size
  const left = ((corner / size - at[0]) * mac.eye * lens) / ahead - aside
  expect(left / mac.width).toBeGreaterThan(0.4)
  expect(left / mac.width).toBeLessThan(0.47)
})

describe('the eyes of whoever looks at them', () => {
  const plan = {
    ...{ k: 1.06, size: 0.6, corner: 790, floor: -1900, ceiling: 900 },
  } as Plan
  it('are straight before them from the usual places', () => {
    for (const at of places) {
      const seen = seenFrom(phone, usually(at), eye)
      const pose = atShelf(seen, screen, plan)
      expect(pose).toMatchObject(STRAIGHT_AHEAD)
      expect(pose.at).toEqual([seen.x, seen.y, eye * seen.far])
    }
    const near = atShelf({ x: 700, y: 9, far: 0.5 }, screen, plan)
    expect(near).toMatchObject(STRAIGHT_AHEAD)
  })
  it.each([
    ['without a room', undefined],
    ['in the room', plan],
  ])('have the front of them where a hand has moved it, %s', (_, room) => {
    for (const far of [0.5, 1, 1.3, 2, 3.5, 5])
      for (const [x, y] of [
        [0, 0],
        [900, -500],
        [-700, 1500],
        [1200, -2600],
      ]) {
        const { at, aside, lens, low } = atShelf({ x, y, far }, screen, room)
        const near = (eye * lens) / at[2]
        for (const [right, up] of [
          [0, 0],
          [250, -800],
        ]) {
          expect((right - at[0]) * near - aside).toBeCloseTo((right - x) / far)
          expect((up - at[1]) * near + low).toBeCloseTo((up - y) / far)
        }
      }
  })
  it('never come close to the other wall, to the floor or to the ceiling', () => {
    const { ceiling, corner, floor, k, size } = plan
    for (const x of [0, 1000, 3000])
      for (const y of [2000, 0, -4000]) {
        const { at } = atShelf({ x, y, far: 4.5 }, screen, plan)
        expect(at[0]).toBeLessThanOrEqual((corner - 419 * k) / size)
        expect(at[1]).toBeLessThanOrEqual((ceiling - 419 * k) / size)
        expect(at[1]).toBeGreaterThan(floor / size)
      }
  })
  it('go there bit by bit', () => {
    let was = atShelf({ x: 1100, y: -2600, far: 1 }, screen, plan)
    for (let far = 1; far < 5; far *= 1.005) {
      const is = atShelf({ x: 1100, y: -2600, far }, screen, plan)
      expect(Math.abs(is.aside - was.aside)).toBeLessThan(12)
      expect(Math.abs(is.low - was.low)).toBeLessThan(14)
      expect(Math.abs(is.lens - was.lens)).toBeLessThan(0.02)
      was = is
    }
  })
})
