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

describe('snow that nobody has stirred up for a while', () => {
  const minutes = (n: number) => n * 60
  /** Whether a flake that sets off now can be seen. */
  const isFalling = ({ snow, rest }: Weather) =>
    !(snow[0] > rest[0] && snow[0] < rest[1])

  it('settles after three minutes in some ten seconds, and the fire rests', () => {
    const weather = new Weather()
    pass(weather, minutes(3) - 1)
    expect(isFalling(weather)).toBe(true)
    expect(weather.rest[2]).toBe(1)
    pass(weather, 5, 0, 180_000)
    expect(isFalling(weather)).toBe(false)
    // At first the last flakes only sink.
    expect(weather.rest[2]).toBe(1)
    expect(weather.isSettled).toBe(false)
    const [before] = pass(weather, 12, 0, 185_000).slice(-2)
    expect(weather.isSettled).toBe(true)
    expect(weather.rest[2]).toBe(0)
    expect(weather.fire[1]).toBeCloseTo(before.fire[1], 2)
  })

  it('begins again from above once somebody is there', () => {
    const weather = new Weather()
    pass(weather, minutes(3) + 20)
    const [sunk] = weather.snow
    weather.touch(200_000)
    expect(weather.isSettled).toBe(false)
    pass(weather, 3, 0, 200_000)
    expect(isFalling(weather)).toBe(true)
    expect(weather.rest[2]).toBeGreaterThan(0.99)
    // None of those that were in the air before is there out of nothing.
    expect(weather.rest[0]).toBeLessThan(-1000)
    expect(weather.rest[1]).toBeCloseTo(sunk, 0)
  })

  it('never settles while somebody is there', () => {
    const weather = new Weather()
    for (let minute = 0; minute < 8; minute++) {
      weather.touch(minute * 60_000)
      pass(weather, minutes(1) - 1, 0, minute * 60_000)
      expect(isFalling(weather)).toBe(true)
    }
  })
})
