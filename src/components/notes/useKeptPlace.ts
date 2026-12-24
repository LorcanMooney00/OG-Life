import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Where the contents were scrolled to, and where each page stood in them. */
export type Kept = {
  /** Which time the book was opened, as a new time starts at the top. */
  visit: number
  scroll: number
  rows: Row[]
}
type Row = { id: string; top: number; isInView: boolean }

const scrollerOf = (el: Element) =>
  el.closest<HTMLElement>('[data-scrolls], .app-scroll')!

function placeOf(contents: HTMLElement, visit: number): Kept {
  const scroller = scrollerOf(contents)
  const view = scroller.getBoundingClientRect()
  const rows = [...contents.querySelectorAll<HTMLElement>('[data-page]')].map(
    (row) => {
      const { top, bottom } = row.getBoundingClientRect()
      const isInView = bottom > view.top && top < view.bottom
      return { id: row.dataset.page!, top, isInView }
    },
  )
  return { visit, scroll: scroller.scrollTop, rows }
}

/** Whether it still stands next to the same page as before. */
function stands(id: string, before: Row[], now: Row[]) {
  const next = (rows: Row[], way: number) =>
    rows[rows.findIndex((row) => row.id === id) + way]?.id
  return [1, -1].some((way) => next(before, way) === next(now, way))
}

/**
 * Finds the contents where they were left. They are held by the page that was read,
 * or if that has moved by another one that was in view, as pages may have come, gone
 * or grown above it since.
 */
export function useKeptPlace(
  contents: RefObject<HTMLElement | null>,
  kept: RefObject<Kept | null>,
  visit: number,
  /** The page that was read in between. */
  read?: string,
) {
  const isDrawn = useRef(false)
  // Also when the news of that page goes, just before all of it is drawn.
  useLayoutEffect(() => {
    if (isDrawn.current) return
    const page = contents.current!
    const scroller = scrollerOf(page)
    const before = kept.current?.visit === visit ? kept.current : undefined
    scroller.scrollTop = before?.scroll ?? 0
    if (!before?.scroll) return
    const now = placeOf(page, visit).rows
    const topOf = (id: string) => now.find((row) => row.id === id)?.top
    const rows = before.rows.filter(({ id }) => topOf(id) !== undefined)
    const held =
      rows.find(({ id }) => id === read && stands(id, before.rows, now)) ??
      rows.find(({ id, isInView }) => id !== read && isInView)
    if (held) scroller.scrollTop += topOf(held.id)! - held.top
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
