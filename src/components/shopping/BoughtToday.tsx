import { memo, useState } from 'react'
import { flushSync } from 'react-dom'
import { isLong, noted } from '../../lib/shopping/amount'
import type { ShoppingItem } from '../../types'
import { Aisle } from './Aisle'
import { Word } from './Word'

const FIRST = 6

type Props = {
  /** The last one first. */
  things: ShoppingItem[]
  onPutBack: (thing: ShoppingItem) => void
}

/** What is in the trolley. Whatever is not, goes back on the list with a tap. */
export const BoughtToday = memo(function BoughtToday({
  things,
  onPutBack,
}: Props) {
  const [all, setAll] = useState(false)
  if (!things.length) return null
  // "1 more" would take as much room as the word itself.
  const shown = all || things.length === FIRST + 1 ? things.length : FIRST
  return (
    <Aisle name="Bought today" className="bought-today">
      <p className="shop-words">
        {things.slice(0, shown).map((thing) => {
          const note = noted(thing.quantity)
          return (
            <Word
              key={thing.id}
              name={thing.name}
              note={isLong(note) ? '' : note}
              struck
              aria-label={`Put ${thing.name} back on the list`}
              onClick={() => onPutBack(thing)}
            />
          )
        })}
        {things.length > shown && (
          <button
            type="button"
            className="shop-rest"
            onClick={(e) => {
              const words = e.currentTarget.parentElement!
              flushSync(() => setAll(true))
              // The first of them, as this button is not there any more.
              words.querySelectorAll('button')[FIRST].focus()
            }}
          >
            {things.length - shown} more
          </button>
        )}
      </p>
    </Aisle>
  )
})
