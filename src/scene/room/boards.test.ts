import { expect, test } from 'vitest'
import { BEGINS, CUT, PIECES } from './boards'

test('every block is cut from one board, with none of its ends in it', () => {
  const ends = BEGINS.map(([a, b]) => [a, b, a + 1, b + 1])
  expect(PIECES).toHaveLength(2 * BEGINS.length)
  PIECES.forEach(([from, further], i) => {
    // There is some choice, or all blocks of one board would be the same.
    expect(further).toBeGreaterThan(CUT)
    for (const end of ends[Math.floor(i / 2)]) {
      expect(end < from || end > from + further + CUT).toBe(true)
    }
  })
})
