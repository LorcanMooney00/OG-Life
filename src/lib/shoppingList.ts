import type { ShoppingItem } from '../types'
import { createId } from './id'
import { normalizeQuantity } from './shoppingDisplay'

export const itemKey = (name: string) =>
  name.trim().replace(/\s+/g, ' ').toLocaleLowerCase()

// Match the database limits, so an item can't be accepted and then refused.
export const MAX_ITEM_NAME = 300
export const MAX_QUANTITY = 120

type Entry = { name: string; quantity?: string | null }

export function addItems(items: ShoppingItem[], entries: Entry[]) {
  let order = items.reduce((max, item) => Math.max(max, item.sortOrder), 0)
  return [
    ...items,
    ...entries.map(({ name, quantity }) => ({
      id: createId(),
      name: name.trim(),
      quantity: normalizeQuantity(quantity),
      purchased: false,
      sortOrder: ++order,
      createdAt: new Date().toISOString(),
    })),
  ]
}

// Reuse the bought row (including its quantity or notes) for the next shop.
export function buyAgain(
  items: ShoppingItem[],
  item: ShoppingItem,
  quantity?: string,
) {
  const others = items.filter((row) => row.id !== item.id)
  return [
    ...others,
    {
      ...item,
      purchased: false,
      quantity: quantity?.trim() || item.quantity,
      sortOrder:
        others.reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1,
    },
  ]
}

export function suggestions(items: ShoppingItem[]) {
  const seen = new Set(
    items.filter((i) => !i.purchased).map((i) => itemKey(i.name)),
  )
  return items
    .filter((i) => i.purchased)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .filter((i) => {
      const key = itemKey(i.name)
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
}

/** Only explicit multipliers are quantities. Preserve names like "2% milk". */
export function parseShoppingList(text: string, items: ShoppingItem[]) {
  const seen = new Set(
    items.filter((i) => !i.purchased).map((i) => itemKey(i.name)),
  )
  const entries: Entry[] = []
  let skipped = 0
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
      .trim()
      .replace(/^(?:[-*•]\s+)?(?:\[[ xX]?\]\s*|[☐☑✓]\s*)?/, '')
      .trim()
    if (!line) continue
    const prefix = line.match(/^(\d+)\s*[x×]\s+(.+)$/i)
    const suffix = line.match(/^(.+?)\s+[x×]\s*(\d+)$/i)
    const name = (prefix?.[2] ?? suffix?.[1] ?? line)
      .slice(0, MAX_ITEM_NAME)
      .trim()
    const key = itemKey(name)
    if (seen.has(key)) {
      skipped++
      continue
    }
    seen.add(key)
    entries.push({ name, quantity: prefix?.[1] ?? suffix?.[2] })
  }
  return { entries, skipped }
}
