import { expect, it } from 'vitest'
import { openness, type Print } from './crowd'

/** A tall block between these two places on either side of the spot at 0. */
const block = (x0: number, x1: number): Print => ({
  ...{ x0, x1, y0: -200, y1: 200 },
  ...{ out: 60, gap: 0 },
})

it('leaves less light the closer something stands', () => {
  expect(openness(0, 0, [], 14)).toBe(1)
  const lights = [2, 10, 40, 160].map((far) =>
    openness(0, 0, [block(far, far + 40)], 14),
  )
  for (let i = 1; i < lights.length; i++)
    expect(lights[i]).toBeGreaterThan(lights[i - 1])
  expect(lights.at(-1)).toBeLessThan(1)
})

it('is the same on every side of what stands there', () => {
  for (const far of [2, 10, 40]) {
    const right = block(far, far + 40)
    const { x0, y0, x1, y1 } = right
    const left = { ...right, x0: -x1, x1: -x0 }
    const over = { ...right, x0: y0, x1: y1, y0: x0, y1: x1 }
    const under = { ...right, x0: y0, x1: y1, y0: -x1, y1: -x0 }
    const light = openness(0, 0, [right], 14)
    for (const other of [left, over, under])
      expect(openness(0, 0, [other], 14)).toBeCloseTo(light)
  }
})
