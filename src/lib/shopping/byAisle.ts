import type { ShoppingItem } from '../../types'
import { aisleOf } from './aisleOf'
import { aisles, type AisleId } from './aisles'

/**
 * Where someone moved it to, or else where its name says it is. A list saved on
 * the device can name an aisle that the app has lost since. Nothing may vanish
 * from the page with it.
 */
export const aisleFor = ({
  aisle,
  name,
}: Pick<ShoppingItem, 'aisle' | 'name'>) =>
  aisles.find(({ id }) => id === aisle)?.id ?? aisleOf(name)

/**
 * Every aisle once, in the order someone walks their shop. One that the app has
 * gained since they chose that order comes last.
 */
export function inOrder(chosen: readonly AisleId[] = []) {
  const place = (id: AisleId) =>
    chosen.includes(id) ? chosen.indexOf(id) : chosen.length
  return [...aisles].sort((a, b) => place(a.id) - place(b.id))
}

/** Things under the aisles they are in, without the aisles that have none. */
export function byAisle(things: ShoppingItem[], order?: readonly AisleId[]) {
  const found = new Map<AisleId, ShoppingItem[]>()
  for (const thing of things) {
    const id = aisleFor(thing)
    found.set(id, [...(found.get(id) ?? []), thing])
  }
  return inOrder(order).flatMap((aisle) => {
    const inAisle = found.get(aisle.id)
    return inAisle ? [{ ...aisle, things: inAisle }] : []
  })
}

/** Whether an aisle someone picks can be kept, so the other person sees it too. */
export const canMove = (items: ShoppingItem[]) =>
  items.some(({ aisle }) => aisle !== undefined)
