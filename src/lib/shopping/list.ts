import type { ShoppingItem } from '../../types'
import { toYmd } from '../date'
import { createId } from '../id'
import type { Written } from './readLine'

// A thing keeps its row for good. Crossing it out or circling it only says
// whether it is on the list, so its amount and aisle are there the next time.

/** The same name, whatever its capitals, spaces and kind of apostrophe. */
export const nameKey = (name: string) =>
  name.trim().replace(/\s+/g, ' ').replace(/[‘’]/g, "'").toLocaleLowerCase()

const change = (
  items: ShoppingItem[],
  id: string,
  changes: Partial<ShoppingItem>,
) => items.map((item) => (item.id === id ? { ...item, ...changes } : item))

/** After everything else, and never 0, which is no place at all. */
const nextPlace = (items: ShoppingItem[]) =>
  items.reduce((last, item) => Math.max(last, item.sortOrder), 0) + 1

/**
 * What is on the list, in the order it was written. Words that were just
 * crossed out can be asked for too, and then stand where they stood.
 */
export const toGet = (
  items: ShoppingItem[],
  still?: { has: (id: string) => boolean },
) =>
  items
    .filter((item) => !item.purchased || still?.has(item.id))
    .sort((a, b) => a.sortOrder - b.sortOrder)

/**
 * Every name once, with what is on the list and then what was bought last in
 * front. A name can have two rows if both people wrote it at the same time.
 */
export function eachOnce(items: ShoppingItem[]) {
  const last = (item: ShoppingItem) =>
    Date.parse(item.boughtAt ?? item.createdAt)
  const names = new Map<string, ShoppingItem>()
  for (const item of [...items].sort(
    (a, b) => +a.purchased - +b.purchased || last(b) - last(a),
  )) {
    const key = nameKey(item.name)
    if (key && !names.has(key)) names.set(key, item)
  }
  return [...names.values()]
}

/**
 * Crossed out today, the last one first, and not on the list again. What has no
 * place was taken off.
 */
export function boughtToday(items: ShoppingItem[], now = new Date()) {
  const today = toYmd(now)
  const isToday = ({ boughtAt }: ShoppingItem) =>
    toYmd(new Date(boughtAt ?? 0)) === today
  return eachOnce(
    items.filter(
      (item) => !item.purchased || (item.sortOrder > 0 && isToday(item)),
    ),
  ).filter((item) => item.purchased)
}

const nameOf = (items: ShoppingItem[], id: string) =>
  nameKey(items.find((item) => item.id === id)?.name ?? '')

/**
 * It is in the trolley, and so is the same name if both people wrote it. It keeps
 * its place, to be put back there.
 */
export function crossOut(items: ShoppingItem[], id: string, now = new Date()) {
  const name = nameOf(items, id)
  const boughtAt = now.toISOString()
  return items.map((item) =>
    item.id === id || (!item.purchased && nameKey(item.name) === name)
      ? // An older copy of the app can put something on it without a place.
        { ...item, purchased: true, boughtAt, sortOrder: item.sortOrder || 1 }
      : item,
  )
}

/** Crossed out by mistake, so it goes back to where it stood. */
export const putBack = (items: ShoppingItem[], id: string) =>
  change(items, id, { purchased: false })

/** Needed again, with the amount it had unless another is given. */
export const circle = (
  items: ShoppingItem[],
  id: string,
  quantity?: string | null,
) =>
  change(items, id, {
    purchased: false,
    sortOrder: nextPlace(items),
    ...(quantity ? { quantity } : {}),
  })

const off = { purchased: true, sortOrder: 0 }

/**
 * Not needed after all. It was not bought, so that day stays as it was. It gives
 * up its place, because a database without `bought_at` only knows when a row
 * last changed. Without a place, that is not taken for the day it was bought.
 *
 * A circle is around a name, so it goes for every row that has it.
 */
export function uncircle(items: ShoppingItem[], id: string) {
  const name = nameOf(items, id)
  return items.map((item) =>
    !item.purchased && nameKey(item.name) === name ? { ...item, ...off } : item,
  )
}

/**
 * Off the list. It can still be circled another time, unless it was only written
 * today. What is older may well have been bought: a database without `bought_at`
 * doesn't know that of anything on the list.
 */
export function takeOff(items: ShoppingItem[], id: string, now = new Date()) {
  const item = items.find((item) => item.id === id)
  const written = item && toYmd(new Date(item.createdAt))
  return written === toYmd(now) && !item?.boughtAt
    ? items.filter((item) => item.id !== id)
    : change(items, id, off)
}

/**
 * Writes things on the list. Nothing is written twice: what is on it already
 * only gets the new amount, and what was bought before is taken up again.
 */
export function write(items: ShoppingItem[], things: Written[]) {
  const known = new Map(
    eachOnce(items).map((item) => [nameKey(item.name), item]),
  )
  let next = items
  for (const { name, quantity } of things) {
    const same = known.get(nameKey(name))
    const item = same ?? {
      id: createId(),
      name,
      quantity: quantity ?? '1',
      purchased: false,
      sortOrder: nextPlace(next),
      createdAt: new Date().toISOString(),
    }
    if (!same) next = [...next, item]
    else if (same.purchased) next = circle(next, same.id, quantity)
    else if (quantity) next = change(next, same.id, { quantity })
    known.set(nameKey(name), { ...item, purchased: false })
  }
  return next
}
