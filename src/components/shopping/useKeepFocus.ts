import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * If the button that has the focus goes from the page, the word that takes its
 * place gets it, or else the heading. Or someone with a keyboard would have to
 * start again at the top of the app.
 */
export function useKeepFocus(page: RefObject<HTMLElement | null>) {
  const last = useRef<{ el: Element; words: Element | null; at: number }>(null)
  useEffect(() => {
    const look = ({ target }: FocusEvent) => {
      const el = target as Element
      const words = el.closest('.shop-words')
      last.current = { el, words, at: [...(words?.children ?? [])].indexOf(el) }
    }
    const root = page.current!
    root.addEventListener('focusin', look)
    return () => root.removeEventListener('focusin', look)
  }, [page])
  useLayoutEffect(() => {
    if (!last.current || last.current.el.isConnected) return
    const { words, at } = last.current
    last.current = null
    if (document.activeElement !== document.body) return
    const next = words?.isConnected
      ? (words.children[at] ?? words.lastElementChild)
      : page.current!.querySelector('.shopping-count')
    ;(next as HTMLElement | null)?.focus({ preventScroll: true })
  })
}
