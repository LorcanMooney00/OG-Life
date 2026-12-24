import { memo, useMemo } from 'react'
import { isLong, noted } from '../../lib/shopping/amount'
import type { AisleId } from '../../lib/shopping/aisles'
import { byAisle } from '../../lib/shopping/byAisle'
import type { ShoppingItem } from '../../types'
import { Aisle } from './Aisle'
import { Word } from './Word'

type Props = {
  /** Every name there is to circle, once. */
  words: ShoppingItem[]
  order?: AisleId[]
  onTap: (word: ShoppingItem, el: Element) => void
}

/** What was bought before, in pencil. Circled in pen, it is on the list. */
export const BuyAgain = memo(function BuyAgain({ words, order, onTap }: Props) {
  const parts = useMemo(
    () =>
      byAisle(
        [...words].sort((a, b) => a.name.localeCompare(b.name)),
        order,
      ),
    [words, order],
  )
  return parts.map((aisle) => (
    <Aisle key={aisle.id} name={aisle.name} heading="h3">
      <p className="shop-words">
        {aisle.things.map((word) => {
          const note = noted(word.quantity)
          return (
            <Word
              key={word.id}
              name={word.name}
              note={isLong(note) ? '' : note}
              aria-pressed={!word.purchased}
              onClick={(e) => onTap(word, e.currentTarget)}
            />
          )
        })}
      </p>
    </Aisle>
  ))
})
