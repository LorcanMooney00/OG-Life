import { expect, it } from 'vitest'
import { stillAt } from './still'

const SCREENS: [number, number][] = [
  [390, 844],
  [1470, 830],
]
const spot = { left: -100, top: 200, width: 2000, height: 700 }
const placed = (zoom: number, top = spot.top) => ({
  ...{ spot: { ...spot, top }, zoom, scale: 1, middle: 0, pens: {} },
})

it('is only there for whoever sees past the light around the board', () => {
  const [phone, laptop] = SCREENS
  const fadedAt = (left: number, zoom = 1, size = phone) => {
    const at = { ...placed(zoom, 64), spot: { ...spot, left, top: 64 } }
    return +stillAt(at, size).faded
  }
  // As far as a phone goes over the wall on either side.
  for (const left of [-700, 200, 390 - 200 - 2000]) {
    expect(fadedAt(left)).toBe(0)
    expect(fadedAt(left, 2)).toBe(0)
  }
  // One sees a little of what is beyond, and then more.
  expect(fadedAt(250)).toBeGreaterThan(0)
  expect(fadedAt(250)).toBeLessThan(0.5)
  expect(fadedAt(1470 - 320 - 2000, 1, laptop)).toBe(1)
  // It is there before it is needed.
  expect(fadedAt(-700, 0.95)).toBeCloseTo(0.5, 6)
  expect(fadedAt(-700, 0.89)).toBe(1)
})
