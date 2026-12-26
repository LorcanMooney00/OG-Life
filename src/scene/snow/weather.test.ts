import { describe, expect, it } from 'vitest'
import type { Point } from '../geometry'
import { Weather } from './weather'

const FRAME = 1000 / 30

/** Lets it snow for so many seconds, while its place moves by so many pixels. */
function pass(weather: Weather, seconds: number, speed = 0, from = 0) {
  const seen: { snow: Point; fire: [number, number] }[] = []
  for (let t = 0; t <= seconds * 1000; t += FRAME) {
    weather.step(from + t, [(speed * t) / 1000, 0, 0])
    seen.push({ snow: weather.snow, fire: weather.fire })
  }
  return seen
}

describe('the weather in the snow globe', () => {
  it('stands still with reduced motion, whatever the shelf does', () => {
    const weather = new Weather()
    weather.isStill = true
    const seen = pass(weather, 3, 500)
    expect(new Set(seen.map((now) => JSON.stringify(now))).size).toBe(1)
  })

  it('sinks calmly, and faster for a while after the shelf has moved', () => {
    const weather = new Weather()
    const sunk = () => weather.snow[0]
    pass(weather, 1)
    const calm = sunk()
    pass(weather, 1, 800, 1000)
    const [, , stirred] = weather.snow
    expect(stirred).toBeGreaterThan(0.6)
    expect(sunk() - calm).toBeGreaterThan(1.5 * calm)
    weather.step(2000, [0, 0, 0])
    const before = pass(weather, 8, 0, 2000)
    expect(weather.snow[2]).toBeLessThan(0.01)
    // It calms down without a halt or a jerk.
    before.slice(1).forEach(({ snow }, i) => {
      expect(snow[2]).toBeLessThanOrEqual(before[i].snow[2])
      expect(snow[0]).toBeGreaterThan(before[i].snow[0])
    })
  })

  it('goes on where it was after a while in which nobody saw it', () => {
    const weather = new Weather()
    pass(weather, 1)
    const { snow, fire } = weather
    weather.step(60_000, [0, 900, 0])
    expect(weather.snow).toEqual(snow)
    expect(weather.fire).toEqual(fire)
  })

  it('has a fire that flickers a little at a time, and never dies down', () => {
    const seen = pass(new Weather(), 120).map(({ fire }) => fire)
    for (const which of [0, 1]) {
      const line = seen.map((fire) => fire[which])
      expect(Math.min(...line)).toBeGreaterThanOrEqual(0)
      expect(Math.max(...line)).toBeLessThanOrEqual(1)
      const steps = line.slice(1).map((n, i) => Math.abs(n - line[i]))
      expect(Math.max(...steps)).toBeLessThan(0.3)
      expect(Math.max(...line) - Math.min(...line)).toBeGreaterThan(0.6)
    }
  })
})
