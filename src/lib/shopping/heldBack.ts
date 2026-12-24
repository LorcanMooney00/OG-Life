import type { ShoppingItem } from '../../types'
import { minimalChange } from '../outbox'
import { applyChange } from '../planner'

/** By id, what the page still shows of a thing. Null is nothing at all. */
export type Held = ReadonlyMap<string, ShoppingItem | null>

/** It stays where it stands. Two people in one shop both want to see that. */
const isStruck = (shown?: ShoppingItem | null, now?: ShoppingItem) =>
  shown?.purchased === false && !!now?.purchased && now.sortOrder > 0

/**
 * What the other person changes moves the rows below it, so the page goes on
 * showing what was there. What is changed here, or crossed out, shows at once.
 */
export function holdBack(
  held: Held,
  was: ShoppingItem[],
  items: ShoppingItem[],
  /** The change was made elsewhere, and has just been read from the server. */
  elsewhere: boolean,
): Held {
  const { prev = [], next = [] } = minimalChange(was, items) ?? {}
  const before = new Map(prev.map((item) => [item.id, item]))
  const now = new Map(next.map((item) => [item.id, item]))
  const still = new Map(held)
  for (const id of new Set([...before.keys(), ...now.keys()])) {
    const shown = held.has(id) ? held.get(id) : before.get(id)
    if (elsewhere && !isStruck(shown, now.get(id))) still.set(id, shown ?? null)
    else still.delete(id)
  }
  return still
}

/**
 * The list with a thing that is tapped where the page shows it, though the other
 * person has rubbed it out since, or taken it off and so taken away its place.
 */
export function withTapped(items: ShoppingItem[], thing: ShoppingItem) {
  const now = items.find(({ id }) => id === thing.id)
  if (!now) return [...items, thing]
  const { sortOrder } = thing
  return now.sortOrder
    ? items
    : items.map((item) => (item === now ? { ...item, sortOrder } : item))
}

/** The list with what is held back as it was. */
export const asShown = (items: ShoppingItem[], held: Held) =>
  held.size
    ? applyChange(items, {
        prev: items.filter(({ id }) => held.has(id)),
        next: [...held.values()].filter((item) => item !== null),
      })
    : items
