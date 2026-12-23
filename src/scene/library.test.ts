import { expect, it } from 'vitest'
import { smooth } from './library'

// At 60 frames a second one frame lands right on the end of a move, give or
// take rounding. A hair above 1 there turned the whole picture black.
it('never eases past the end of a move', () => {
  for (let i = 0; i < 1000; i++)
    expect(smooth(1 - (i * Number.EPSILON) / 2)).toBeLessThanOrEqual(1)
})
