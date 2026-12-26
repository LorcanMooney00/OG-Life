import { useEffect, type RefObject } from 'react'

/**
 * Marks the book while someone finds their way in it with the Tab key. Only they need
 * a frame around where they are. Browsers draw it after any writing, also by thumb.
 */
export function useTabKey(book: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const look = (e: Event) => {
      const isKey = e instanceof KeyboardEvent
      if (!isKey || e.key === 'Tab')
        // It may be gone by now, if that very press has closed it.
        book.current?.toggleAttribute('data-tab-key', isKey)
    }
    window.addEventListener('keydown', look, true)
    window.addEventListener('pointerdown', look, true)
    return () => {
      window.removeEventListener('keydown', look, true)
      window.removeEventListener('pointerdown', look, true)
    }
  }, [book])
}
