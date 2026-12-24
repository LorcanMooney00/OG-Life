import { memo } from 'react'
import type { AisleId } from '../../lib/shopping/aisles'
import { byAisle } from '../../lib/shopping/byAisle'
import { toGet } from '../../lib/shopping/list'
import type { ShoppingItem } from '../../types'
import { Aisle } from './Aisle'
import { Thing } from './Thing'
import type { Crossed } from './useCrossedOut'

type Props = {
  items: ShoppingItem[]
  /** Crossed out a moment ago, and still standing where they were. */
  crossed: Crossed
  /** What needs no "just added", once the page has settled. */
  seen: ReadonlySet<string> | null
  order?: AisleId[]
  onTap: (thing: ShoppingItem) => void
  onOpen: (id: string) => void
}

/** The list, under the aisles in the order you walk them. */
export const ToGet = memo(function ToGet({
  items,
  crossed,
  seen,
  order,
  onTap,
  onOpen,
}: Props) {
  return byAisle(toGet(items, crossed), order).map(({ id, name, things }) => (
    <Aisle
      key={id}
      name={name}
      closing={things.every((thing) => crossed.get(thing.id))}
    >
      <ul>
        {things.map((thing) => (
          <Thing
            key={thing.id}
            thing={thing}
            closing={crossed.get(thing.id)}
            isNew={!!seen && !seen.has(thing.id)}
            onTap={onTap}
            onOpen={onOpen}
          />
        ))}
      </ul>
    </Aisle>
  ))
})
