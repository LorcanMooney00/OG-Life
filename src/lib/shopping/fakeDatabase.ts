import type { SupabaseClient } from '@supabase/supabase-js'
import type { ShoppingItem } from '../../types'

type Row = { id: string; [column: string]: unknown }

export const item = (changes: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id: 'i',
  name: 'Milk',
  quantity: '2',
  purchased: false,
  sortOrder: 1,
  createdAt: '2026-12-24T09:00:00Z',
  ...changes,
})

/**
 * For tests: a table with these things in it, as they are while someone changes
 * them here. It keeps what it was sent, and refuses a column that is `missing`.
 */
export function fakeDatabase(things: ShoppingItem[], ...missing: string[]) {
  const calls: unknown[] = []
  let table: Row[] = things.map(({ id, name, purchased, sortOrder }) => ({
    id,
    item_name: name,
    purchased,
    sort_order: sortOrder,
  }))
  const send = <T>(sent: object, done: () => T) => {
    calls.push(sent)
    const rows = [sent].flat()
    const column = missing.find((name) => rows.some((row) => name in row))
    const message = `Could not find the '${column}' column of 'shopping_items' in the schema cache`
    return Promise.resolve(
      column
        ? { data: null, error: { code: 'PGRST204', message } }
        : { data: done(), error: null },
    )
  }
  const has = (row: Row, values: object) =>
    Object.entries(values).every(([column, value]) => row[column] === value)
  const from = () => ({
    update: (fields: object) => ({
      eq: (_: string, id: string) => ({
        select: () =>
          send(fields, () => {
            const found = table.filter((row) => row.id === id)
            return found.map((row) => Object.assign(row, fields))
          }),
      }),
    }),
    upsert: (rows: Row[], how: { ignoreDuplicates: boolean }) =>
      send(rows, () => {
        for (const row of rows) {
          const there = table.find(({ id }) => id === row.id)
          if (!there) table.push(row)
          else if (!how.ignoreDuplicates) Object.assign(there, row)
        }
      }),
    delete: () => ({
      in: (_: string, ids: string[]) => ({
        match: (still: object) =>
          send(ids, () => {
            table = table.filter(
              (row) => !ids.includes(row.id) || !has(row, still),
            )
          }),
      }),
    }),
  })
  return {
    calls,
    client: { from } as unknown as SupabaseClient,
    /** The names that are in it, and those that are on the list. */
    names: () => table.map((row) => row.item_name),
    toGet: () => table.filter((r) => !r.purchased).map((r) => r.item_name),
    row: (id: string) => table.find((row) => row.id === id),
  }
}
