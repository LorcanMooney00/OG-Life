import { expect, it } from 'vitest'
import { isChristmas } from './season'

it.each([
  [new Date(2026, 10, 30, 23, 59), false],
  [new Date(2026, 11, 1), true],
  [new Date(2026, 11, 26), true],
  [new Date(2027, 0, 7, 23, 59), true],
  [new Date(2027, 0, 8), false],
  [new Date(2027, 6, 7), false],
])('on %s it is Christmas on the shelf: %s', (day, is) => {
  expect(isChristmas(day)).toBe(is)
})
