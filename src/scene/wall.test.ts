import { describe, expect, it } from 'vitest'
import { Wall } from './wall'

const FRAME = 1000 / 60

/** Every place it passes until it stands still. */
function passes(wall: Wall, frames = 200) {
  const seen = [wall.at]
  while (wall.step(FRAME) && seen.length < frames) seen.push(wall.at)
  return [...seen, wall.at]
}
const steps = (seen: number[]) => seen.slice(1).map((n, i) => n - seen[i])

describe('looking up to the board', () => {
  it('gets there in under a second, slowly at both ends', () => {
    const wall = new Wall()
    wall.go(1)
    const seen = passes(wall)
    const each = steps(seen)
    expect(wall.at).toBe(1)
    expect(seen.length * FRAME).toBeLessThan(1000)
    expect(Math.min(...each)).toBeGreaterThanOrEqual(0)
    expect(each[0]).toBeLessThan(0.001)
    expect(each.at(-1)).toBeLessThan(0.001)
  })

  it('turns back halfway without a jump, and still arrives', () => {
    const wall = new Wall()
    wall.go(1)
    for (let i = 0; i < 25; i++) wall.step(FRAME)
    const before = wall.at
    wall.step(FRAME)
    const speed = wall.at - before
    wall.go(0)
    const each = steps(passes(wall))
    expect(Math.abs(each[0] - speed)).toBeLessThan(0.01)
    expect(wall.at).toBe(0)
  })

  it('leaves the shelf where it is while the reader looks at the books', () => {
    expect(new Wall().shift(844, 1941)).toEqual([0, 0])
  })
})
