import { describe, expect, it } from 'vitest'
import { alertAt } from '../../lib/goalAlert'
import { newGoal, type Goal } from '../../lib/goals'
import { alertWords } from './slipWords'

// A Thursday, just after ten.
const now = new Date(2026, 11, 24, 10, 10)
const words = (start: string, changes: Partial<Goal> = {}) => {
  const alert = alertAt({ days: -1, time: '19:00' })
  const goal = { title: 'Bins', creator: 'me', kind: 'day', start } as const
  return alertWords(newGoal({ ...goal, alert, ...changes }), now)
}

describe('what comes of an alert', () => {
  it('says when the next one is, with the year if that is far away', () => {
    expect(words('2026-12-29')).toMatch(/^Next alert: .*\b28\b.* at /)
    expect(words('2026-12-29')).not.toMatch(/2026/)
    expect(words('2026-12-25')).toMatch(/^Next alert: today at /)
    const aim = { kind: 'aim', until: '2028-03-01' } as const
    expect(words('2026-12-01', aim)).toMatch(/2028/)
  })

  it('says why there is none to come', () => {
    expect(words('2026-12-24')).toMatch(/already passed/)
    expect(words('2026-12-29', { done: ['2026-12-24'] })).toMatch(/ticked/)
  })
})
