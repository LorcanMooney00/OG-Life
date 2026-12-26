import { describe, expect, it } from 'vitest'
import { HURRY, Turn } from './turn'

const FRAME = 1000 / 60

/** Every place it passes until it stands still. */
function passes(turn: Turn, frames = 200) {
  const seen = [turn.at]
  while (turn.step(FRAME) && seen.length < frames) seen.push(turn.at)
  return [...seen, turn.at]
}
const steps = (seen: number[]) => seen.slice(1).map((n, i) => n - seen[i])

describe('turning to the board', () => {
  it('gets there in little more than a second, slowly at both ends', () => {
    const turn = new Turn()
    turn.go(1)
    const seen = passes(turn)
    const each = steps(seen)
    expect(turn.at).toBe(1)
    expect(seen.length * FRAME).toBeLessThan(1130)
    expect(Math.min(...each)).toBeGreaterThanOrEqual(0)
    expect(each[0]).toBeLessThan(0.001)
    expect(each.at(-1)).toBeLessThan(0.001)
  })

  it('turns back halfway without a jump, and still arrives', () => {
    const turn = new Turn()
    turn.go(1)
    for (let i = 0; i < 25; i++) turn.step(FRAME)
    const before = turn.at
    turn.step(FRAME)
    const speed = turn.at - before
    turn.go(0)
    const each = steps(passes(turn))
    expect(Math.abs(each[0] - speed)).toBeLessThan(0.01)
    expect(turn.at).toBe(0)
  })

  it('has the rest over with quickly for somebody who taps', () => {
    const turn = new Turn()
    turn.go(1)
    for (let i = 0; i < 30; i++) turn.step(FRAME)
    turn.go(1, HURRY)
    expect(passes(turn).length * FRAME).toBeLessThan(200)
    expect(turn.at).toBe(1)
  })
})
