import type { SupabaseClient } from '@supabase/supabase-js'
import type { ShoppingItem } from '../../types'
import { mayBeMissing } from '../missingColumns'
import {
  changedFields,
  everyRow,
  MAX_INSERT,
  removeRows,
} from '../supabaseData'
import { aisles } from './aisles'
import { normalizeQuantity } from './amount'
import { boughtToday } from './list'

type Row = {
  id: string
  created_by: string
  item_name: string
  quantity: string | null
  purchased: boolean
  sort_order: number | null
  /** Optional — present once supabase/shopping_aisles.sql has been run. */
  aisle?: string | null
  bought_at?: string | null
  created_at: string
  updated_at: string
}
const columns = mayBeMissing('sort_order', 'bought_at', 'aisle')

export function rowToShoppingItem(r: Row): ShoppingItem {
  const sortOrder = r.sort_order ?? 0
  return {
    id: r.id,
    name: r.item_name,
    creator: r.created_by,
    quantity: normalizeQuantity(r.quantity),
    purchased: r.purchased,
    sortOrder,
    createdAt: r.created_at,
    // Crossing it out was the last thing done to it, unless it has no place on
    // the list. Then it was taken off, and the day it was bought isn't known.
    boughtAt:
      r.bought_at ?? (r.purchased && sortOrder > 0 ? r.updated_at : null),
    // A newer copy of the app can have aisles that this one doesn't know.
    aisle:
      'aisle' in r
        ? (aisles.find(({ id }) => id === r.aisle)?.id ?? null)
        : undefined,
  }
}

export async function fetchShoppingItems(
  client: SupabaseClient,
): Promise<ShoppingItem[]> {
  const rows = await everyRow<Row>((from, to) =>
    client
      .from('shopping_items')
      // Also works when a column in it has not been added yet.
      .select('*')
      .order('created_at')
      .order('id')
      .range(from, to),
  )
  columns.learnFrom(rows[0])
  // Put in order here, as the database may have no column for their place.
  return rows.map(rowToShoppingItem).sort((a, b) => a.sortOrder - b.sortOrder)
}

const toRow = (item: ShoppingItem) => ({
  item_name: item.name,
  quantity: normalizeQuantity(item.quantity),
  purchased: item.purchased,
  sort_order: item.sortOrder,
  bought_at: item.boughtAt ?? null,
  aisle: item.aisle ?? null,
})

const wasJustBought = (item: ShoppingItem) => boughtToday([item]).length > 0

function newRow(item: ShoppingItem, userId: string) {
  const { bought_at, aisle, ...always } = toRow(item)
  return {
    id: item.id,
    created_by: userId,
    ...always,
    // As old as it is, also when an Undo writes it anew. Every row in a request has
    // this, as the database refuses a list in which it is missing from one of them.
    created_at: item.createdAt,
    // An old word that Undo brings back was not bought today. Its having no place
    // says so where there is no `bought_at`.
    ...(item.purchased && !wasJustBought(item) && { sort_order: 0 }),
    // Only an Undo adds a thing that has these.
    ...(bought_at && { bought_at }),
    ...(aisle && { aisle }),
  }
}

/** Says whether the row was still there: the other person can rub it out. */
async function updateRow(
  client: SupabaseClient,
  was: ShoppingItem,
  item: ShoppingItem,
) {
  let isThere = true
  const error = await columns.save(
    [changedFields(toRow(was), toRow(item))],
    async ([fields]) => {
      const reply = await client
        .from('shopping_items')
        .update(fields)
        .eq('id', item.id)
        .select('id')
      isThere = reply.data?.length !== 0
      return reply
    },
  )
  if (error) throw error
  return isThere
}

export async function persistShoppingChange(
  client: SupabaseClient,
  userId: string,
  prev: ShoppingItem[],
  next: ShoppingItem[],
) {
  const before = new Map(prev.map((item) => [item.id, item]))
  const kept = new Set(next.map(({ id }) => id))
  const gone = prev.filter(({ id }) => !kept.has(id))
  // What the other person has circled or crossed out since is not rubbed out.
  for (const purchased of [true, false]) {
    const same = gone.filter((item) => item.purchased === purchased)
    const ids = same.map(({ id }) => id)
    await removeRows(client, 'shopping_items', ids, { purchased })
  }

  const additions: ShoppingItem[] = []
  for (const item of next) {
    const was = before.get(item.id)
    if (was && (await updateRow(client, was, item))) continue
    if (!was || !item.purchased || wasJustBought(item)) additions.push(item)
  }

  // A pasted list goes in one request, up to the most the database accepts. A row
  // can be there already, after a lost reply or an Undo, and then stays as it is.
  for (let i = 0; i < additions.length; i += MAX_INSERT) {
    const batch = additions.slice(i, i + MAX_INSERT)
    const error = await columns.save(
      batch.map((item) => newRow(item, userId)),
      (rows) =>
        client
          .from('shopping_items')
          .upsert(rows, { onConflict: 'id', ignoreDuplicates: true }),
    )
    if (error) throw error
  }
}
