import type { ShoppingItem } from '../../types'
import { noted } from './amount'
import { aisles } from './aisles'
import { aisleFor } from './byAisle'
import { nameKey, toGet } from './list'
import type { Written } from './readLine'

const some = (names: string[]) =>
  names.length > 3
    ? names.slice(0, 2).join(', ') + ` and ${names.length - 2} more`
    : names.join(', ')

/**
 * A short word back about what was just written, as it may stand further down
 * the page than anyone can see.
 */
export function said(
  before: ShoppingItem[],
  after: ShoppingItem[],
  things: Written[],
) {
  const listed = new Set(toGet(before).map((item) => nameKey(item.name)))
  const wasOn = ({ name }: Written) => listed.has(nameKey(name))
  // With a new amount there was something to write down after all.
  const already = things.filter((thing) => wasOn(thing) && !thing.quantity)
  const known = already.length
    ? 'Already on the list: ' + some(already.map(({ name }) => name))
    : ''
  const written = things.length - already.length
  if (!written) return known
  if (things.length > 1)
    return [`${written} written down`, known].filter(Boolean).join('. ')
  const [thing] = things
  if (wasOn(thing))
    return `${thing.name}, now ${noted(thing.quantity) || 'just one'}`
  const item = toGet(after).find(
    (row) => nameKey(row.name) === nameKey(thing.name),
  )
  const aisle = aisles.find(({ id }) => id === aisleFor(item ?? thing))
  return `${thing.name}, in ${aisle?.name}`
}
