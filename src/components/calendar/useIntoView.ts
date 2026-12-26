import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useLocation } from 'react-router-dom'
import { glide } from '../board/glide'

/** Where the line of a to-do is on the page. */
export const todoLine = (id: string) => `.cal-todos [data-plan="${id}"]`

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
    // Another side of the board comes right in front of the reader.
    const inline = board ? 'center' : 'nearest'
    const go = (behavior: ScrollBehavior) =>
      found.scrollIntoView({ block: 'nearest', inline, behavior })
    if (board) glide(board, () => go('instant'))
    else
      go(
        matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      )
  })
  return (place: string) => {
    wanted.current = place
  }
}
