import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * If the button that has the focus goes from the page, the heading gets it. Or
 * someone with a keyboard would have to start again at the top of the app.
 */
export function useKeepFocus(page: RefObject<HTMLElement | null>) {
  const last = useRef<Element | null>(null)
  useEffect(() => {
    const look = ({ target }: FocusEvent) => {
      last.current = target as Element
    }
    const root = page.current!
    root.addEventListener('focusin', look)
    return () => root.removeEventListener('focusin', look)
  }, [page])
  useLayoutEffect(() => {
    if (!last.current || last.current.isConnected) return
    last.current = null
    if (document.activeElement !== document.body) return
    const heading = page.current!.querySelector<HTMLElement>('.shopping-count')
    heading?.focus({ preventScroll: true })
  })
}
