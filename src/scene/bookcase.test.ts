import { describe, expect, it } from 'vitest'
import { bindings } from '../lib/bindings'
import { scaleOf } from './bookcase'
import { JAR } from './things/jar'

describe('the row of books', () => {
  it.each([
    [412, 915],
    [390, 844],
    [360, 640],
    [320, 568],
    [412, 700],
    [844, 390],
    [820, 1180],
    [1280, 800],
  ])('fits a screen of %i by %i, wide enough to tap', (width, height) => {
    const { stout, gap } = scaleOf(width, height)
    const spines = bindings.map((b) => b.thick * stout)
    const jar = JAR.wide * stout
    const row = spines.reduce((sum, w) => sum + w + gap, jar)
    expect(width - row).toBeGreaterThan(20)
    // The narrowest phones have no more to give.
    const least = width < 340 ? 34 : 38
    expect(Math.min(...spines) + gap).toBeGreaterThan(least)
  })
})
