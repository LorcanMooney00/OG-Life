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
    const scroller = sheet.closest<HTMLElement>('[data-scrolls], .app-scroll')!
    const line = sheet.querySelectorAll('.note-line')[openAt ?? -1]
    scroller.scrollTop = 0
    if (!line) return
    const top = line.getBoundingClientRect().top
    scroller.scrollTop = top - scroller.getBoundingClientRect().top - ABOVE
  }, [page, openAt])
}
