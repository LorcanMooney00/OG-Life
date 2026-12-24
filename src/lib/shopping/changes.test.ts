import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShoppingItem } from '../../types'
import {
  boughtToday,
  circle,
  crossOut,
  eachOnce,
  putBack,
  takeOff,
  toGet,
  uncircle,
  write,
} from './list'

const thing = (
  id: string,
  changes: Partial<ShoppingItem> = {},
): ShoppingItem => ({
  id,
  name: id,
  quantity: '1',
  purchased: false,
  sortOrder: 1,
  createdAt: '2026-12-01T09:00:00Z',
  ...changes,
})
const bought = (id: string, boughtAt: string, sortOrder = 1) =>
  thing(id, { purchased: true, boughtAt, sortOrder })
const ids = (items: ShoppingItem[]) => items.map(({ id }) => id)
const find = (items: ShoppingItem[], id: string) =>
  items.find((item) => item.id === id)

const lastWeek = '2026-12-17T18:00:00Z'
const now = new Date('2026-12-24T11:00:00Z')

beforeEach(() => void vi.stubEnv('TZ', 'Europe/Dublin'))
afterEach(() => void vi.unstubAllEnvs())

describe('crossing out', () => {
  const milk = thing('milk', { quantity: '2', aisle: 'chilled', sortOrder: 4 })
  const list = [milk, thing('bread')]
  it('notes when, and touches nothing else', () => {
    const next = crossOut(list, 'milk', now)
    expect(next).toEqual([
      { ...milk, purchased: true, boughtAt: now.toISOString() },
      list[1],
    ])
    expect(ids(boughtToday(next, now))).toEqual(['milk'])
  })
  it('goes back to where it stood', () => {
    const [back] = putBack(crossOut(list, 'milk', now), 'milk')
    expect(back).toMatchObject({ purchased: false, sortOrder: 4 })
  })
  it('crosses out both rows of a name that two people wrote', () => {
    const twice = [thing('mine', { name: 'Milk' }), thing('milk')]
    expect(toGet(crossOut(twice, 'mine', now))).toEqual([])
  })
  it('counts as bought also from a row that never had a place', () => {
    const next = crossOut([thing('milk', { sortOrder: 0 })], 'milk', now)
    expect(ids(boughtToday(next, now))).toEqual(['milk'])
  })
})

describe('circling something', () => {
  const list = [
    { ...bought('milk', lastWeek, 3), quantity: '2' },
    thing('bread', { sortOrder: 7 }),
  ]
  it('puts it last, with the amount it had unless another is given', () => {
    const [milk] = circle(list, 'milk')
    expect(milk).toMatchObject({ purchased: false, quantity: '2' })
    expect(milk.sortOrder).toBe(8)
    expect(circle(list, 'milk', '6')[0].quantity).toBe('6')
  })
  it('is not a day it was bought when the circle is rubbed out', () => {
    const next = uncircle(circle(list, 'milk'), 'milk')
    expect(find(next, 'milk')).toMatchObject({
      purchased: true,
      boughtAt: lastWeek,
      sortOrder: 0,
    })
    expect(boughtToday(next, new Date(lastWeek))).toEqual([])
  })
  it('gives it a place again the next time, and never 0', () => {
    const alone = uncircle(circle([list[0]], 'milk'), 'milk')
    expect(circle(alone, 'milk')[0].sortOrder).toBe(1)
  })
  it('rubs out both rows of a name that two people wrote', () => {
    const twice = [thing('mine'), thing('theirs')]
    for (const row of twice) row.name = 'Milk'
    expect(toGet(uncircle(twice, 'mine'))).toEqual([])
  })
  it('leaves what the other person has just crossed out as it is', () => {
    const next = crossOut(list, 'bread', now)
    expect(uncircle(next, 'bread')).toEqual(next)
  })
})

describe('taking something off', () => {
  const createdAt = '2026-12-24T08:00:00Z'
  it('forgets what was only written today', () => {
    const list = [thing('milk', { createdAt }), thing('bread')]
    expect(takeOff(list, 'milk', now)).toEqual([thing('bread')])
  })
  it.each([
    ['was bought before', { createdAt, boughtAt: lastWeek }],
    ['is older, as it may have been bought', {}],
  ])('keeps a word to circle that %s', (_, changes) => {
    const next = takeOff([thing('milk', changes)], 'milk', now)
    expect(toGet(next)).toEqual([])
    expect(ids(eachOnce(next))).toEqual(['milk'])
  })
  it('does not call it bought after a slip of the finger', () => {
    const slip = putBack(crossOut([thing('milk')], 'milk', now), 'milk')
    expect(boughtToday(takeOff(slip, 'milk'), now)).toEqual([])
  })
  it('takes one of two rows, and leaves the other', () => {
    const twice = [thing('mine'), thing('theirs')]
    for (const row of twice) row.name = 'Milk'
    expect(ids(toGet(takeOff(twice, 'mine')))).toEqual(['theirs'])
  })
})

describe('writing on the list', () => {
  const list = [
    thing('milk', { name: 'Milk', quantity: '2', sortOrder: 3 }),
    { ...bought('eggs', lastWeek), name: 'Eggs', quantity: '6' },
  ]
  const shown = (items: ShoppingItem[]) =>
    toGet(items).map(({ name, quantity }) => [name, quantity])

  it('puts new things last, one of them unless it says how many', () => {
    const next = write(list, [
      { name: 'Bread', quantity: null },
      { name: 'Mince', quantity: '500g' },
    ])
    expect(shown(next)).toEqual([
      ['Milk', '2'],
      ['Bread', '1'],
      ['Mince', '500g'],
    ])
    expect(new Set(ids(next)).size).toBe(4)
  })
  it('gives what is on it the new amount, or leaves it as it is', () => {
    expect(write(list, [{ name: ' MILK ', quantity: null }])).toBe(list)
    const next = write(list, [{ name: 'milk', quantity: '4' }])
    expect(next).toEqual([{ ...list[0], quantity: '4' }, list[1]])
  })
  it('takes up what was bought before, with its amount', () => {
    expect(shown(write(list, [{ name: 'eggs', quantity: null }]))).toEqual([
      ['Milk', '2'],
      ['Eggs', '6'],
    ])
    expect(shown(write(list, [{ name: 'eggs', quantity: '12' }]))).toEqual([
      ['Milk', '2'],
      ['Eggs', '12'],
    ])
  })
  it('never writes a thing twice, however it is spelled', () => {
    const next = write(list, [
      { name: "Goat's cheese", quantity: null },
      { name: 'goat’s  Cheese', quantity: '2' },
      { name: 'Eggs', quantity: null },
      { name: 'eggs', quantity: '12' },
    ])
    expect(shown(next)).toEqual([
      ['Milk', '2'],
      ["Goat's cheese", '2'],
      ['Eggs', '12'],
    ])
  })
})
