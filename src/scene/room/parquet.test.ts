import { expect, test } from 'vitest'
import { TIMES, blockAt } from './parquet'

/** A part of the floor that is larger than all that comes again. */
const squares = Array.from({ length: 900 }, (_, i) => [
  (i % 30) - 4,
  Math.floor(i / 30) - 4,
])

test('the blocks cover the floor, and none lies over another', () => {
  for (const [x, z] of squares) {
    const { from, lies } = blockAt(x + 0.5, z + 0.5)
    const along = lies ? x - from[0] : z - from[1]
    expect(along).toBeGreaterThanOrEqual(0)
    expect(along).toBeLessThan(TIMES)
    expect(lies ? z - from[1] : x - from[0]).toBe(0)
    // Every square of a block knows the same one.
    for (let i = 0; i < TIMES; i++) {
      const [a, b] = lies ? [from[0] + i, from[1]] : [from[0], from[1] + i]
      expect(blockAt(a + 0.5, b + 0.5)).toEqual({ from, lies })
    }
  }
})

test('the first arrow points right into the corner of the room', () => {
  expect(blockAt(0.5, 0.5)).toEqual({ from: [0, 0], lies: true })
  expect(blockAt(0.5, 1.5)).toEqual({ from: [0, 1], lies: false })
})
