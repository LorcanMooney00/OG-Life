import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { ShoppingItem } from '../types'
import { circle, crossOut } from './shopping/list'
import { persistShoppingChange } from './supabaseData'

/** Records what would be sent. Only a column that is `missing` is refused. */
function recorder(...missing: string[]) {
  const calls: unknown[] = []
  const send = (body: object) => {
    calls.push(body)
    const column = missing.find((name) =>
      [body].flat().some((row) => name in row),
    )
    const message = `Could not find the '${column}' column of 'shopping_items' in the schema cache`
    const error = column ? { code: 'PGRST204', message } : null
    return Object.assign(Promise.resolve({ error }), {
      eq: () => Promise.resolve({ error }),
    })
  }
  const from = () => ({ insert: send, update: send })
  return { calls, client: { from } as unknown as SupabaseClient }
}

const item = (changes: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id: 'i',
  name: 'Milk',
  quantity: '2',
  purchased: false,
  sortOrder: 1,
  createdAt: '',
  ...changes,
})

describe('saving a shopping list that has a day and an aisle', () => {
  const day = '2026-12-24T11:00:00.000Z'
  const bread = item({ id: 'b', name: 'Bread' })
  const crossed = (...items: ShoppingItem[]) =>
    items.map(({ id }) => crossOut(items, id, new Date(day))[0])
  /** The app as it is when it opens, before it knows what is missing. */
  const justOpened = () => {
    vi.resetModules()
    return import('./supabaseData')
  }
  it('sends only when it was crossed out, and Undo takes that back', async () => {
    const { calls, client } = recorder()
    await persistShoppingChange(client, 'me', [item()], crossed(item()))
    await persistShoppingChange(client, 'me', crossed(item()), [item()])
    expect(calls).toEqual([
      { purchased: true, bought_at: day },
      { purchased: false, bought_at: null },
    ])
  })

  it('sends the aisle it was moved to, and when it goes by its name again', async () => {
    const { calls, client } = recorder()
    const moved = item({ aisle: 'frozen' })
    await persistShoppingChange(client, 'me', [item()], [moved])
    await persistShoppingChange(client, 'me', [moved], [item({ aisle: null })])
    expect(calls).toEqual([{ aisle: 'frozen' }, { aisle: null }])
  })

  it.each([
    { missing: ['bought_at', 'aisle'], kept: {} },
    { missing: ['aisle'], kept: { bought_at: day } },
    { missing: ['bought_at'], kept: { aisle: 'frozen' } },
  ])('does without $missing, and asks only once', async ({ missing, kept }) => {
    const { calls, client } = recorder(...missing)
    const { persistShoppingChange } = await justOpened()
    const [milk] = crossed(item({ aisle: 'frozen' }))
    await persistShoppingChange(client, 'me', [item()], [milk])
    expect(calls).toHaveLength(missing.length + 1)
    expect(calls.at(-1)).toEqual({ purchased: true, ...kept })
    await persistShoppingChange(client, 'me', [bread], crossed(bread))
    expect(calls).toHaveLength(missing.length + 2)
  })

  it('adds a whole pasted list to a database without them', async () => {
    const { calls, client } = recorder('bought_at', 'aisle')
    const { persistShoppingChange } = await justOpened()
    // Undo puts back what was bought before along with it.
    const list = [bread, item({ aisle: 'frozen' }), ...crossed(item())]
    await persistShoppingChange(client, 'me', [], list)
    expect(calls).toHaveLength(3)
    expect(calls[2]).toEqual(
      list.map(({ id, name, purchased }) => ({
        id,
        created_by: 'me',
        item_name: name,
        quantity: '2',
        purchased,
        sort_order: 1,
      })),
    )
  })

  it('adds what was just written in one request, with or without them', async () => {
    const { calls, client } = recorder('bought_at', 'aisle')
    const { persistShoppingChange } = await justOpened()
    await persistShoppingChange(client, 'me', [], [item(), bread])
    expect(calls).toHaveLength(1)
  })

  it('does the same for the place on the list', async () => {
    const { calls, client } = recorder('sort_order')
    const { persistShoppingChange } = await justOpened()
    await persistShoppingChange(client, 'me', [bread], circle([bread], 'b'))
    await persistShoppingChange(client, 'me', [bread], circle([bread], 'b'))
    // It was all there was to send, so nothing is sent without it.
    expect(calls).toEqual([{ sort_order: 2 }])
  })

  it('sends what an older copy of the app left waiting', async () => {
    const { calls, client } = recorder()
    const { persistShoppingChange } = await justOpened()
    const waiting = JSON.parse(
      JSON.stringify({ prev: [item()], next: [item({ purchased: true })] }),
    )
    await persistShoppingChange(client, 'me', waiting.prev, waiting.next)
    expect(calls).toEqual([{ purchased: true }])
  })

  it('loads it in order, and saves only what a loaded row has', async () => {
    const app = await justOpened()
    const load = (...rows: object[]) => {
      const page = {
        order: () => page,
        range: () => Promise.resolve({ data: rows, error: null }),
      }
      const from = () => ({ select: () => page })
      return app.fetchShoppingItems({ from } as unknown as SupabaseClient)
    }
    const { calls, client } = recorder()
    const cross = () =>
      app.persistShoppingChange(client, 'me', [bread], crossed(bread))
    const second = { id: 'second', sort_order: 2 }
    const loaded = await load(second, { id: 'first', sort_order: 1 })
    expect(loaded.map(({ id }) => id)).toEqual(['first', 'second'])
    await cross()
    // The columns were added while the app was open.
    await load({ ...second, bought_at: null, aisle: null })
    await cross()
    expect(calls).toEqual([
      { purchased: true },
      { purchased: true, bought_at: day },
    ])
  })
})
