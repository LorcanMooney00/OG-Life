import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Brings what was just written, moved or unfolded into view, as soon as it can be
 * seen on the page. It may first have to wait for its week to open.
 */
export function useIntoView(root: RefObject<HTMLElement | null>) {
  const { key } = useLocation()
  /** Where on the page to find it, and the address that has to be left first. */
  const wanted = useRef({ place: '', leaving: '' })
  useLayoutEffect(() => {
    const { place, leaving } = wanted.current
    if (!place || leaving === key) return
    const found = root.current!.querySelector(place)
    if (!found?.getClientRects().length) return
    wanted.current.place = ''
    found.scrollIntoView({
      block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  })
  return {
    bring(place: string) {
      wanted.current = { place, leaving: '' }
    },
    /** For what opens at a new address, which first goes to the top of its page. */
    bringNext(place: string) {
      wanted.current = { place, leaving: key }
    },
  }
}
