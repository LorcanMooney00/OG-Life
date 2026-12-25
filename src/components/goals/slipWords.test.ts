import { describe, expect, it } from 'vitest'
import { alertAt } from '../../lib/goalAlert'
import { newGoal, type Goal } from '../../lib/goals'
import { alertWords, datesOfMonth, pageChoices } from './slipWords'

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

describe('the choices on a slip', () => {
  it('has the first days of the next weeks or months, and its own', () => {
    const weeks = pageChoices('week', '2026-12-07', now)
    expect(weeks).toHaveLength(14)
    expect(weeks.slice(1, 3)).toEqual([
      ['2026-12-21', 'This week'],
      ['2026-12-28', 'Next week'],
    ])
    const months = pageChoices('month', '2026-12-01', new Date(2026, 11, 31))
    expect(months).toHaveLength(13)
    expect(months.slice(0, 3)).toEqual([
      ['2026-12-01', 'This month'],
      ['2027-01-01', 'January'],
      ['2027-02-01', 'February'],
    ])
    expect(months.at(-1)).toEqual(['2027-12-01', 'December 2027'])
  })

  it('names the dates of a month', () => {
    const named = datesOfMonth.map(([, name]) => name)
    const some = [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30, 31]
    expect(some.map((date) => named[date - 1]).join(' ')).toBe(
      '1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 23rd 30th Last day',
    )
  })
})
