import { useEffect, useRef, type RefObject } from 'react'
import type { usePlace } from './usePlace'

/**
 * For the keyboard. What had the focus goes with the page it was on, so carry on
 * from the next one: from its top, or in the contents from the page that was read.
 */
export function useCarryOn(
  book: RefObject<HTMLElement | null>,
  { at, key }: Pick<ReturnType<typeof usePlace>, 'at' | 'key'>,
  read?: string,
) {
  const last = useRef(key)
  useEffect(() => {
    if (last.current === key) return
    last.current = key
    const from = document.activeElement
    // Beside an open page, the row that led to it is still there.
    if (from !== document.body && !from?.matches('.contents-row')) return
    const find = (what: string) =>
      book.current!.querySelector<HTMLElement>(what)
    const next =
      (at === 'page' && find('.note-page')) ||
      find(`.contents-row[data-page='${read}']`) ||
      find('.notes-sheet')
    next?.focus({ preventScroll: true })
  }, [book, at, key, read])
}
