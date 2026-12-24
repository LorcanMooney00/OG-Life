import { useLayoutEffect, type RefObject } from 'react'

/** Leaves room above the line that was looked for, so it can be read in its place. */
const ABOVE = 200

/** Begins a page at its top, or a long one at the line that was looked for. */
export function usePageStart(
  page: RefObject<HTMLElement | null>,
  openAt?: number,
) {
  useLayoutEffect(() => {
    const sheet = page.current!
    const scroller = sheet.closest('[data-scrolls], .app-scroll')!
    scroller.scrollTop = 0
    // One that was rubbed out is drawn too, but has no place among the lines.
    const lines = sheet.querySelectorAll('.note-line:not([data-gone])')
    const line = lines[openAt ?? -1]
    if (!line) return
    const { top } = line.getBoundingClientRect()
    scroller.scrollTop = top - scroller.getBoundingClientRect().top - ABOVE
  }, [page, openAt])
}
