import { expect, it } from 'vitest'
import { StepBack } from './stepBack'

/** Moves it so far in each of so many pictures, and says how large it is then. */
const move = (
  stand: StepBack,
  by: number,
  pictures: number,
  holds = true,
  writing = false,
) => {
  for (let i = 0; i < pictures; i++) stand.step(by, 16, holds, writing)
  return stand.scale
}

it('steps back further the further it is moved, but hardly for a tiny push', () => {
  expect(move(new StepBack(), 1, 20)).toBeGreaterThan(0.995)
  const some = move(new StepBack(), 5, 14)
  expect(some).toBeLessThan(0.99)
  expect(move(new StepBack(), 20, 14)).toBeLessThan(some)
  expect(move(new StepBack(), 40, 60)).toBeCloseTo(0.93)
})
it('stays back while the board is held, and is close again soon after', () => {
  const stand = new StepBack()
  move(stand, 20, 20)
  expect(move(stand, 0, 60)).toBeCloseTo(0.93)
  expect(move(stand, 0, 10, false)).toBeGreaterThan(0.95)
  expect(move(stand, 0, 40, false)).toBe(1)
})
it('stays where it is while somebody writes', () => {
  expect(move(new StepBack(), 30, 20, false, true)).toBe(1)
})
