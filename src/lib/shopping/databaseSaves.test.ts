import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShoppingItem } from '../../types'
import { fakeDatabase, item } from './fakeDatabase'
import { circle, crossOut } from './list'

const day = '2026-12-24T11:00:00.000Z'
const milk = item()
const bread = item({ id: 'b', name: 'Bread' })
const crossed = (thing: ShoppingItem) =>
  crossOut([thing], thing.id, new Date(day))[0]

/** The app as it is when it opens, before it knows what is missing. */
const justOpened = () => {
  vi.resetModules()
  return import('./database')
}
let app: Awaited<ReturnType<typeof justOpened>>
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date(day) })
  app = await justOpened()
})
afterEach(() => vi.useRealTimers())

describe('saving the shopping list', () => {
  it('sends only what was changed here, and Undo takes that back', async () => {
    const { calls, client } = fakeDatabase([milk])
    await app.persistShoppingChange(client, 'me', [milk], [milk])
    expect(calls).toEqual([])
    await app.persistShoppingChange(client, 'me', [milk], [crossed(milk)])
    await app.persistShoppingChange(client, 'me', [crossed(milk)], [milk])
    expect(calls).toEqual([
      { purchased: true, bought_at: day },
      { purchased: false, bought_at: null },
    ])
  })

  it('sends the aisle it was moved to, and when it goes by its name again', async () => {
    const { calls, client } = fakeDatabase([milk])
    const moved = item({ aisle: 'frozen' })
    const back = item({ aisle: null })
    await app.persistShoppingChange(client, 'me', [milk], [moved])
    await app.persistShoppingChange(client, 'me', [moved], [back])
    expect(calls).toEqual([{ aisle: 'frozen' }, { aisle: null }])
  })

  it('sends what an older copy of the app left waiting', async () => {
    const { calls, client } = fakeDatabase([milk])
    const waiting = JSON.parse(
      JSON.stringify({ prev: [milk], next: [item({ purchased: true })] }),
    )
    await app.persistShoppingChange(client, 'me', waiting.prev, waiting.next)
    expect(calls).toEqual([{ purchased: true }])
  })

  it('adds and removes a very long list in a few requests', async () => {
    const { calls, client, names } = fakeDatabase([])
    const pasted = Array.from({ length: 1100 }, (_, i) => item({ id: 'i' + i }))
    await app.persistShoppingChange(client, 'me', [], pasted)
    expect(calls.map((rows) => (rows as []).length)).toEqual([500, 500, 100])
    expect(names()).toHaveLength(1100)
    await app.persistShoppingChange(client, 'me', pasted, [])
    expect(calls).toHaveLength(3 + 11)
    expect(names()).toHaveLength(0)
  })
})

describe('a database without the day or the aisle', () => {
  it.each([
    { missing: ['bought_at', 'aisle'], kept: {} },
    { missing: ['aisle'], kept: { bought_at: day } },
    { missing: ['bought_at'], kept: { aisle: 'frozen' } },
  ])('does without $missing, and asks only once', async ({ missing, kept }) => {
    const { calls, client } = fakeDatabase([milk, bread], ...missing)
    const changed = crossed(item({ aisle: 'frozen' }))
    await app.persistShoppingChange(client, 'me', [milk], [changed])
    expect(calls).toHaveLength(missing.length + 1)
    expect(calls.at(-1)).toEqual({ purchased: true, ...kept })
    await app.persistShoppingChange(client, 'me', [bread], [crossed(bread)])
    expect(calls).toHaveLength(missing.length + 2)
  })

  it('takes a whole list that Undo brings back, as old as it was', async () => {
    const { calls, client } = fakeDatabase([], 'bought_at', 'aisle')
    const createdAt = '2026-12-02T09:00:00Z'
    const peas = item({ id: 'f', aisle: 'frozen', createdAt })
    const list = [bread, peas, crossed(milk)]
    await app.persistShoppingChange(client, 'me', [], list)
    expect(calls).toHaveLength(3)
    expect(calls[2]).toEqual(
      list.map(({ id, name, purchased, createdAt }) => ({
        id,
        created_by: 'me',
        created_at: createdAt,
        item_name: name,
        quantity: '2',
        purchased,
        sort_order: 1,
      })),
    )
  })

  it('is not asked for them when something is just written', async () => {
    const { calls, client } = fakeDatabase([], 'bought_at', 'aisle')
    await app.persistShoppingChange(client, 'me', [], [milk, bread])
    expect(calls).toHaveLength(1)
  })

  it('can do without the place on the list as well', async () => {
    const { calls, client } = fakeDatabase([bread], 'sort_order')
    const circled = circle([bread], 'b')
    await app.persistShoppingChange(client, 'me', [bread], circled)
    await app.persistShoppingChange(client, 'me', [bread], circled)
    // It was all there was to send, so nothing is sent without it.
    expect(calls).toEqual([{ sort_order: 2 }])
  })

  it('is read in order, and learns of a column from its rows', async () => {
    const load = (...rows: object[]) => {
      const page = {
        order: () => page,
        range: () => Promise.resolve({ data: rows, error: null }),
      }
      const from = () => ({ select: () => page })
      return app.fetchShoppingItems({ from } as unknown as SupabaseClient)
    }
    const { calls, client } = fakeDatabase([bread])
    const second = { id: 'second', sort_order: 2 }
    const loaded = await load(second, { id: 'first', sort_order: 1 })
    expect(loaded.map(({ id }) => id)).toEqual(['first', 'second'])
    await app.persistShoppingChange(client, 'me', [bread], [crossed(bread)])
    // The columns were added while the app was open.
    await load({ ...second, bought_at: null, aisle: null })
    await app.persistShoppingChange(client, 'me', [bread], [crossed(bread)])
    expect(calls).toEqual([
      { purchased: true },
      { purchased: true, bought_at: day },
    ])
  })
})
