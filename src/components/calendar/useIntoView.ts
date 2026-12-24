import { useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * Brings what was just written, moved or unfolded into view, as soon as it can be
 * seen on the page. It may first have to wait for its week to open.
 */
export function useIntoView(root: RefObject<HTMLElement | null>) {
  /** Where on the page to find it. */
  const wanted = useRef('')
  useLayoutEffect(() => {
    const found = wanted.current && root.current!.querySelector(wanted.current)
    if (!found || !found.getClientRects().length) return
    wanted.current = ''
    found.scrollIntoView({
      block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  })
  return (selector: string) => {
    wanted.current = selector
  }
}
