import { expect, it } from 'vitest'
import { Notch } from './notch'

/** How large it is after each of these steps. */
const pull = (from: number, ...steps: number[]) => {
  const notch = new Notch()
  let size = from
  return steps.map((by) => (size = notch.next(size, by)))
}

it('holds at the usual size, from either side, until it is pulled further', () => {
  expect(pull(0.9, 1.05, 1.06, 1.03).slice(1)).toEqual([1, 1])
  expect(pull(1.1, 0.95, 0.95, 0.97).slice(1)).toEqual([1, 1])
})
it('goes on from there without a jump, or back to where it came from', () => {
  const [held, on] = pull(0.96, 1.05, 1.05)
  expect(held).toBe(1)
  expect(on).toBeCloseTo((0.96 * 1.05 * 1.05) / 1.05)
  const [, , back] = pull(0.96, 1.05, 0.96, 0.96).slice(-3)
  expect(back).toBeGreaterThan(0.95)
  expect(back).toBeLessThan(1)
})
it('is not felt by whoever begins there', () => {
  expect(pull(1, 1.01, 1.01)).toEqual([1.01, 1.01 * 1.01])
  expect(pull(1, 0.99)).toEqual([0.99])
})
it('does not hold what goes past it in one large step', () => {
  expect(pull(0.8, 1.6)[0]).toBeCloseTo(1.28 / 1.05)
})
