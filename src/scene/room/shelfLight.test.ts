import { expect, test } from 'vitest'
import { between, EVENING } from '../light/lamp'
import type { Light } from '../renderer'
import { SOME_ROOM, type Plan } from './plan'
import { onBookcase } from './shelfLight'

const own: Light = {
  pool: [10, 200, 900],
  depth: -20,
  evening: { ...EVENING, squat: 1.2 },
  settle: 0,
  dim: 0.8,
}

test('in front of the books the shelf keeps the light that it has', () => {
  for (const isDark of [false, true]) {
    const there = onBookcase({ ...SOME_ROOM, isDark }, [0, 0, 0])
    const { apart, ...rest } = between(own, there, 0)
    expect(apart!.part).toBe(0)
    expect(rest).toEqual({ ...own, evening: { ...own.evening } })
  }
})

test('from further away the bookcase is in the light of the room', () => {
  const there = onBookcase({ ...SOME_ROOM, isDark: true }, [100, 50, -900])
  const { apart, pool, dim } = between(own, there, 1)
  expect(apart!.part).toBe(1)
  expect(pool).toEqual(there.pool)
  expect(dim).toBeCloseTo(there.dim)
  // Its front and the wall go along with the reader, in the units of the bookcase.
  const { bookcase, size } = SOME_ROOM
  const [front, wall] = [bookcase.front / size, SOME_ROOM.wall / size]
  expect(apart!.front).toBeCloseTo(front - 900)
  expect(apart!.deep).toBeCloseTo(front - wall)
})

test('that light is the same however large the bookcase is in the room', () => {
  const { bookcase, size, wall, ...room } = SOME_ROOM
  const [there, larger] = [1, 2].map((more) => {
    const sides = Object.entries(bookcase).map(([side, n]) => [side, n * more])
    const plan: Plan = {
      ...{ ...room, isDark: true, bookcase: Object.fromEntries(sides) },
      ...{ size: size * more, wall: wall * more },
    }
    return onBookcase(plan, [100, 50, -900])
  })
  expect(larger).toEqual(there)
})

test('that light is the same however high the bookcase hangs', () => {
  const lower = { ...SOME_ROOM, floor: SOME_ROOM.floor + 200, isDark: true }
  const there = onBookcase({ ...SOME_ROOM, isDark: true }, [0, 0, 0])
  expect(onBookcase(lower, [0, 0, 0])).toEqual(there)
})
