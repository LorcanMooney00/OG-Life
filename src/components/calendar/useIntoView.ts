import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useLocation } from 'react-router-dom'
import { glide } from '../board/glide'

/** Where the line of a to-do is on the page. */
export const todoLine = (id: string) => `.cal-todos [data-plan="${id}"]`

/** Another side of the board comes right in front of the reader, or the beginning of a
 * line that is wider than the screen on a large board. What can be read already stays
 * where it is, and is only moved clear of what is over or under it. */
export function showOnBoard(board: HTMLElement, line: Element) {
  const { left, width } = line.getBoundingClientRect()
  const { scrollLeft } = board
  line.scrollIntoView({
    ...{ block: 'nearest', behavior: 'instant' },
    inline: width > innerWidth ? 'start' : 'center',
  })
  if (left >= 0 && left + width / 2 <= innerWidth) board.scrollLeft = scrollLeft
}

/**
 * Brings what was just written, moved or unfolded into view, as soon as it can be
 * seen on the page. It may first have to wait for its week to open.
 */
export function useIntoView(root: RefObject<HTMLElement | null>) {
  const { key, state } = useLocation()
  const last = useRef(key)
  /** Where on the page to find it. */
  const wanted = useRef('')
  useLayoutEffect(() => {
    if (last.current !== key) {
      last.current = key
      // A to-do that is new, or in another week now, comes with the address.
      if (state?.todo) wanted.current = todoLine(state.todo)
    }
    const found = wanted.current && root.current!.querySelector(wanted.current)
    if (!found || !found.getClientRects().length) return
    wanted.current = ''
    const board = found.closest<HTMLElement>('.board')
    if (board) return glide(board, () => showOnBoard(board, found))
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    found.scrollIntoView({
      ...{ block: 'nearest', inline: 'nearest' },
      behavior: isCalm ? 'instant' : 'smooth',
    })
  })
  return (place: string) => {
    wanted.current = place
  }
}
