import { expect, it } from 'vitest'
import { formatLongDate, parseYmd } from './date'
import { goalIndex } from './goalIndex'
import { newGoal, type Goal } from './goals'

const today = parseYmd('2026-12-24')
const find = (start: string, changes: Partial<Goal>) =>
  goalIndex(
    [newGoal({ title: 'It', creator: 'me', kind: 'day', start, ...changes })],
    today,
  ).map(({ heading, url }) => [heading, url.split('date=')[1] ?? 'today'])
const day = (ymd: string) => 'Goal · ' + formatLongDate(parseYmd(ymd))

it('says when a goal comes next and opens that page', () => {
  expect(find('2026-12-01', { repeat: 'daily' })).toEqual([
    [day('2026-12-24'), 'today'],
  ])
  expect(find('2026-12-15', { repeat: 'biweekly' })).toEqual([
    [day('2026-12-29'), '2026-12-29'],
  ])
  expect(find('2026-12-21', { kind: 'week' })).toEqual([
    ['Goal · any day this week', 'today'],
  ])
  expect(find('2026-12-14', { kind: 'week', repeat: 'biweekly' })).toEqual([
    ['Goal · any day next week', '2026-12-28'],
  ])
})

it('says which month a goal is for', () => {
  const month = { kind: 'month', repeat: 'monthly' } as const
  const [[now]] = find('2026-12-01', month)
  expect(now).toBe('Goal · any day this month')
  expect(find('2027-03-01', month)).toEqual([['Goal · in March', '2027-03-01']])
  expect(find('2028-03-01', month)[0][0]).toContain('2028')
})

it('opens an aim on today', () => {
  expect(find('2026-10-01', { kind: 'aim' })).toEqual([
    ['Goal · to aim for', 'today'],
  ])
})

it('names the year only where it could be another one', () => {
  const by = (until: string) => find('2026-10-01', { kind: 'aim', until })[0][0]
  expect(by('2027-06-01')).not.toContain('2027')
  expect(by('2028-06-01')).toContain('2028')
  expect(find('2028-02-29', {})[0][0]).toContain('2028')
  expect(find('2028-02-28', { kind: 'week' })[0][0]).toContain('2028')
})

it('leaves out what is over', () => {
  expect(find('2026-12-23', {})).toEqual([])
  expect(find('2026-09-01', { kind: 'aim', done: ['2026-12-05'] })).toEqual([])
})
