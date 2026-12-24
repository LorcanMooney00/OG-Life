import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Where the contents were scrolled to, and which pages were in view there. */
export type Kept = {
  /** Which time the book was opened, as a new time starts at the top. */
  visit: number
  scroll: number
  rows: { id: string; top: number }[]
}

const topOf = (el: Element) => el.getBoundingClientRect().top
const scrollerOf = (el: Element) =>
  el.closest<HTMLElement>('[data-scrolls], .app-scroll')!

function placeOf(contents: HTMLElement, visit: number): Kept {
  const scroller = scrollerOf(contents)
  const { top, bottom } = scroller.getBoundingClientRect()
  const rows = [...contents.querySelectorAll<HTMLElement>('[data-page]')]
    .filter((row) => {
      const at = row.getBoundingClientRect()
      return at.bottom > top && at.top < bottom
    })
    .map((row) => ({ id: row.dataset.page!, top: topOf(row) }))
  return { visit, scroll: scroller.scrollTop, rows }
}

/**
 * Finds the contents where they were left. They are held by a page that was in view,
 * as others may have come, gone or grown above it since.
 */
export function useKeptPlace(
  contents: RefObject<HTMLElement | null>,
  kept: RefObject<Kept | null>,
  visit: number,
  /** The page that was read in between. It goes to the top when it is written on. */
  read?: string,
) {
  const isDrawn = useRef(false)
  // Also when the news of that page goes, just before all of it is drawn.
  useLayoutEffect(() => {
    if (isDrawn.current) return
    const scroller = scrollerOf(contents.current!)
    const { scroll, rows } =
      kept.current?.visit === visit ? kept.current : { scroll: 0, rows: [] }
    scroller.scrollTop = scroll
    if (!scroll) return
    for (const { id, top } of rows) {
      const row = contents.current!.querySelector(`[data-page='${id}']`)
      if (!row || id === read) continue
      scroller.scrollTop += topOf(row) - top
      return
    }
  })
  useLayoutEffect(() => {
    const page = contents.current!
    const frame = requestAnimationFrame(() => (isDrawn.current = true))
    return () => {
      cancelAnimationFrame(frame)
      kept.current = placeOf(page, visit)
    }
  }, [contents, kept, visit])
}
