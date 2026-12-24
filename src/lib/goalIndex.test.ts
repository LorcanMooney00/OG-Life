import { expect, it } from 'vitest'
import { formatLongDate, parseYmd } from './date'
import { goalIndex } from './goalIndex'
import { newGoal, type Goal } from './goals'

const today = parseYmd('2026-12-24')
const find = (start: string, changes: Partial<Goal>) =>
  goalIndex(
    [newGoal({ title: 'It', creator: 'me', kind: 'day', start, ...changes })],
    today,
  ).map(({ heading, url }) => [heading, url.split('date=')[1]])
const day = (ymd: string) => 'Goal · ' + formatLongDate(parseYmd(ymd))

it('says when a goal comes next and opens that page', () => {
  expect(find('2026-12-01', { repeat: 'daily' })).toEqual([
    [day('2026-12-24'), '2026-12-24'],
  ])
  expect(find('2026-12-15', { repeat: 'biweekly' })).toEqual([
    [day('2026-12-29'), '2026-12-29'],
  ])
  expect(find('2026-12-21', { kind: 'week' })).toEqual([
    ['Goal · any day this week', '2026-12-24'],
  ])
  expect(find('2026-12-14', { kind: 'week', repeat: 'biweekly' })).toEqual([
    ['Goal · any day next week', '2026-12-28'],
  ])
})

it('opens an aim on today', () => {
  expect(find('2026-10-01', { kind: 'aim' })).toEqual([
    ['Goal · to aim for', '2026-12-24'],
  ])
})

it('leaves out what is over', () => {
  expect(find('2026-12-23', {})).toEqual([])
  expect(find('2026-09-01', { kind: 'aim', done: ['2026-12-05'] })).toEqual([])
})
