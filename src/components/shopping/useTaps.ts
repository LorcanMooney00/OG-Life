import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { haptic } from '../../lib/haptics'
import { withTapped } from '../../lib/shopping/heldBack'
import { circle, crossOut, putBack, uncircle } from '../../lib/shopping/list'
import type { ShoppingItem } from '../../types'

type Current = {
  items: ShoppingItem[]
  onChange: (next: ShoppingItem[]) => void
  page: RefObject<HTMLElement | null>
  /** Holds something on the page where it is. */
  keep: (el: Element) => void
  /** Shows what the other person has done with it, if that still waits. */
  letIn: (id: string) => void
  open: (id: string) => void
  /** Someone is in the shop. */
  buying: () => void
}

/**
 * What a tap on a thing or a word does. That goes by what the page shows, so it
 * works as well when the other person has just taken that very thing off.
 *
 * Rows and words are only drawn again when they change, so what they call has to
 * stay the same. It looks up here what is current.
 */
export function useTaps(current: Current) {
  const latest = useRef(current)
  useLayoutEffect(() => {
    latest.current = current
  })
  const [taps] = useState(() => {
    const save = (next: ShoppingItem[], { id }: ShoppingItem) => {
      latest.current.onChange(next)
      latest.current.letIn(id)
      haptic()
    }
    const itemsWith = (thing: ShoppingItem) =>
      withTapped(latest.current.items, thing)
    return {
      cross(thing: ShoppingItem) {
        const change = thing.purchased ? putBack : crossOut
        save(change(itemsWith(thing), thing.id), thing)
        latest.current.buying()
      },
      putBack(thing: ShoppingItem) {
        const { page, keep } = latest.current
        keep(page.current!.querySelector('.bought-today')!)
        save(putBack(itemsWith(thing), thing.id), thing)
      },
      circle(word: ShoppingItem, el: Element) {
        const { items, keep } = latest.current
        keep(el)
        const next = word.purchased
          ? circle(itemsWith(word), word.id)
          : uncircle(items, word.id)
        save(next, word)
      },
      open(id: string) {
        latest.current.letIn(id)
        latest.current.open(id)
      },
    }
  })
  return taps
}
