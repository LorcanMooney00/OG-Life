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
  it('gets there in less than two seconds, slowly at both ends', () => {
    const turn = new Turn()
    turn.go(1)
    const seen = passes(turn)
    const each = steps(seen)
    expect(turn.at).toBe(1)
    expect(seen.length * FRAME).toBeLessThan(1850)
    expect(Math.min(...each)).toBeGreaterThanOrEqual(0)
    expect(each[0]).toBeLessThan(0.001)
    expect(each.at(-1)).toBeLessThan(0.001)
  })

  it('sets off at once', () => {
    const turn = new Turn()
    turn.go(1)
    turn.step(FRAME)
    expect(turn.at).toBeGreaterThan(0)
  })

  it('stands still before that if it is asked to', () => {
    const turn = new Turn()
    turn.rest(0.3)
    turn.go(1, { pace: 1200, before: 150 })
    const seen = passes(turn)
    const still = seen.filter((at) => at === 0.3)
    expect(still.length * FRAME).toBeGreaterThan(130)
    expect(still.length * FRAME).toBeLessThan(180)
    expect(seen.length * FRAME).toBeLessThan(1230)
  })

  it('turns back halfway without a jump, and still arrives', () => {
    const turn = new Turn()
    turn.go(1)
    for (let i = 0; i < 40; i++) turn.step(FRAME)
    const before = turn.at
    turn.step(FRAME)
    const speed = turn.at - before
    turn.go(0)
    expect(turn.goal).toBe(0)
    const each = steps(passes(turn))
    expect(Math.abs(each[0] - speed)).toBeLessThan(0.002)
    expect(turn.at).toBe(0)
  })

  it('says where it goes and how long it still takes', () => {
    const turn = new Turn()
    expect(turn.goal).toBe(0)
    turn.go(1)
    expect(turn.goal).toBe(1)
    const whole = turn.left
    turn.step(FRAME)
    expect(turn.left).toBeCloseTo(whole - FRAME)
    passes(turn)
    expect(turn.left).toBe(0)
    expect(turn.goal).toBe(1)
  })

  it('has the rest over with quickly for somebody who taps', () => {
    const turn = new Turn()
    turn.go(1)
    for (let i = 0; i < 30; i++) turn.step(FRAME)
    turn.go(1, { pace: HURRY })
    expect(passes(turn).length * FRAME).toBeLessThan(200)
    expect(turn.at).toBe(1)
  })

  it.each([50, 100, 180, 400])(
    'arrives as soon on a device that takes %i ms for a picture',
    (took) => {
      const turn = new Turn()
      turn.go(1)
      let pictures = 1
      while (turn.step(took)) pictures++
      expect(turn.at).toBe(1)
      // The first slow one is let pass, and the last is on its way when time is up.
      expect(pictures * took).toBeLessThan(1950 + 2 * took)
    },
  )

  it.each([400, 700])('skips nothing when an early one takes %i ms', (took) => {
    const turn = new Turn()
    turn.rest(1)
    turn.go(0)
    turn.step(FRAME)
    turn.step(took)
    expect(turn.at).toBeGreaterThan(0.99)
    const each = steps(passes(turn))
    expect(turn.at).toBe(0)
    expect(Math.min(...each)).toBeGreaterThan(-0.02)
  })

  it('skips nothing after a single slow picture', () => {
    const turn = new Turn()
    turn.go(1)
    for (let i = 0; i < 45; i++) turn.step(FRAME)
    const before = turn.at
    turn.step(FRAME)
    const usual = turn.at - before
    const then = turn.at
    turn.step(120)
    expect(turn.at - then).toBeLessThan(usual * 2.6)
    const each = steps(passes(turn))
    expect(Math.max(...each)).toBeLessThan(usual * 1.2)
  })
})
