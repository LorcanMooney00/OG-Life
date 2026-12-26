import { describe, expect, it } from 'vitest'
import { aroundOf } from './around'
import { scaleOf } from './bookcase'
import { eyeAt } from './renderer'

/** Half of the widest thing that stands beyond a picture. */
const HALF = 110

const at = (width: number, height: number, post?: number) => {
  const { k } = scaleOf(width, height)
  const eye = eyeAt(width, height)
  const size = [width, height, eye]
  return { k, eye, ...aroundOf(size, { k, deck: 0 }, post && post * k) }
}

describe('the bare wood beside the pictures', () => {
  it.each([
    [1180, 820],
    [1280, 690],
    [1440, 780],
    [1440, 900],
    [1728, 995],
    [1920, 970],
    [2560, 1300],
  ])('has room for something on a screen of %i by %i', (width, height) => {
    const { k, eye, side, half, out, across, back } = at(width, height, 430)
    // All of it is in sight, and none of it is in front of the picture.
    const seen = across + ((width / 2) * (eye + back + 120 * k)) / eye
    expect(out! + HALF * k).toBeLessThan(seen)
    expect(out! - HALF * k).toBeGreaterThan(side + half)
  })

  it.each([
    [320, 568],
    [393, 852],
    [820, 1180],
  ])('is not in sight on a screen of %i by %i', (width, height) => {
    expect(at(width, height).out).toBeUndefined()
  })

  it.each([
    [667, 375],
    [852, 393],
    [956, 440],
  ])('stays bare on a phone held sideways, %i by %i', (width, height) => {
    expect(at(width, height, 430).out).toBeUndefined()
  })
})
