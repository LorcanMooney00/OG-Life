import { useEffect, useRef, type RefObject } from 'react'

/**
 * For the keyboard. What had the focus goes with the page it was on, so carry on
 * from the next one: from its top, or in the contents from the page that was read.
 */
export function useCarryOn(
  book: RefObject<HTMLElement | null>,
  address: string,
  read?: string,
) {
  const last = useRef(address)
  useEffect(() => {
    if (last.current === address) return
    last.current = address
    if (document.activeElement !== document.body) return
    const row = book.current!.querySelector<HTMLElement>(
      `.contents-row[data-page='${read}']`,
    )
    const sheet = book.current!.querySelector<HTMLElement>('.notes-sheet')
    const next = row ?? sheet
    next?.focus({ preventScroll: true })
  }, [book, address, read])
}
