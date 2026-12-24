import { describe, expect, it } from 'vitest'
import { boughtToday, circle, crossOut, uncircle } from './shopping/list'
import { rowToShoppingItem } from './supabaseData'

describe('reading the shopping list', () => {
  const changed = '2026-12-24T11:00:00.123456+00:00'
  const row = {
    id: 'i',
    created_by: 'me',
    item_name: 'Milk',
    quantity: null,
    purchased: true,
    sort_order: 3,
    created_at: '2026-12-01T09:00:00+00:00',
    updated_at: changed,
  }
  const empty = { bought_at: null, aisle: null }
  const last = '2026-12-17T18:00:00+00:00'

  it('knows the day it was bought, or else when it last changed', () => {
    expect(rowToShoppingItem({ ...row, ...empty, bought_at: last })).toEqual({
      id: 'i',
      name: 'Milk',
      creator: 'me',
      quantity: '1',
      purchased: true,
      sortOrder: 3,
      createdAt: row.created_at,
      boughtAt: last,
      aisle: null,
    })
    for (const columns of [{}, empty])
      expect(rowToShoppingItem({ ...row, ...columns }).boughtAt).toBe(changed)
  })
  it('does not take a change to anything else for that day', () => {
    for (const columns of [{}, empty])
      for (const other of [{ purchased: false }, { sort_order: 0 }])
        expect(
          rowToShoppingItem({ ...row, ...columns, ...other }).boughtAt,
        ).toBeNull()
  })
  it('knows an aisle only if this copy of the app does', () => {
    const aisle = (changes: object) =>
      rowToShoppingItem({ ...row, ...changes }).aisle
    expect(aisle({ aisle: 'frozen' })).toBe('frozen')
    expect(aisle({ aisle: 'garden' })).toBeNull()
    expect(aisle({ aisle: null })).toBeNull()
    expect(aisle({})).toBeUndefined()
  })

  it.each([
    ['an older database', {}],
    ['a newer one', { ...empty, bought_at: last }],
  ])('keeps a circle that was rubbed out from today, in %s', (_, columns) => {
    const now = new Date(changed)
    const old = rowToShoppingItem({ ...row, ...columns, updated_at: last })
    const [milk] = uncircle(circle([old], 'i'), 'i')
    expect(boughtToday([milk], now)).toEqual([])
    // As it comes back from the database, which has noted the change.
    const { purchased, sortOrder: sort_order } = milk
    const back = { ...row, ...columns, purchased, sort_order }
    expect(boughtToday([rowToShoppingItem(back)], now)).toEqual([])
    // Crossed out for real, it does count.
    const [real] = crossOut(circle([old], 'i'), 'i', now)
    const saved = { ...back, sort_order: real.sortOrder }
    const bought = 'bought_at' in columns ? { bought_at: real.boughtAt } : {}
    expect(boughtToday([real], now)).toHaveLength(1)
    expect(
      boughtToday([rowToShoppingItem({ ...saved, ...bought })], now),
    ).toHaveLength(1)
  })
})
