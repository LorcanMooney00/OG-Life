import { useLayoutEffect, useRef, type RefObject } from 'react'

export const topOf = (el: Element) => el.getBoundingClientRect().top

/** More than half of it is above what can be seen, so nobody sees it go. */
export function isAbove(el: Element) {
  const { top, bottom } = el.getBoundingClientRect()
  return (top + bottom) / 2 < topOf(el.closest('.app-scroll')!)
}

/** The first thing in view that stays on the page, to hold the page by. */
export const firstInView = (
  page: Element,
  isLeaving: (el: HTMLElement) => boolean,
) =>
  [
    ...page.querySelectorAll<HTMLElement>(
      '.thing, .bought-today, .shopping-again > *',
    ),
  ].find((el) => !isLeaving(el) && !isAbove(el))

/**
 * Holds something where it is on the screen while the list above it grows or
 * shrinks. Call what this returns just before the change.
 */
export function useKeepPlace(root: RefObject<HTMLElement | null>) {
  const kept = useRef<{ el: Element; top: number } | null>(null)
  useLayoutEffect(() => {
    if (!kept.current) return
    const { el, top } = kept.current
    kept.current = null
    const page = root.current!
    const scroller = page.closest<HTMLElement>('.app-scroll')!
    const paper = (where: '--gap' | '--room', height: number) =>
      page.style.setProperty(where, height + 'px')
    paper('--gap', 0)
    paper('--room', 0)
    if (!el.isConnected) return
    scroller.scrollTop += topOf(el) - top
    // Where there is nothing left to scroll, blank paper makes up for it: where a
    // line has gone from the list, or else at the foot of the page.
    const rest = topOf(el) - top
    if (rest <= -1 && !el.closest('.shopping-list')) paper('--gap', -rest)
    if (rest >= 1) {
      const { paddingBottom } = getComputedStyle(page.parentElement!)
      const end = scroller.getBoundingClientRect().bottom
      const { bottom } = page.getBoundingClientRect()
      paper('--room', end - parseFloat(paddingBottom) - bottom + rest)
      scroller.scrollTop += rest
    }
  })
  return (el: Element) => {
    kept.current = { el, top: topOf(el) }
    // Newer browsers hold something as well, and not always the same thing.
    const { style } = root.current!.closest<HTMLElement>('.app-scroll')!
    style.overflowAnchor = 'none'
    // The change is drawn by then. If there was none, nothing is to be held.
    requestAnimationFrame(() => {
      style.overflowAnchor = ''
      kept.current = null
    })
  }
}
