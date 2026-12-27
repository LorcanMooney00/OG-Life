import { useEffectEvent, useLayoutEffect, type RefObject } from 'react'
import { useSpace } from '../../lib/space'
import { keepBoard } from './keepBoard'

/** Remembers the board for whoever sees it from the shelves while its page isn't open: when
 * they go to a book, and when they put the app away, as it may start with a book next time.
 * Until all of its lists are there it stays as it was the last time. */
export function useKeptBoard(
  board: RefObject<HTMLElement | null>,
  isWhole: boolean,
) {
  const { me } = useSpace()
  const keep = useEffectEvent((view: HTMLElement) => {
    if (isWhole) keepBoard(me.id, view)
  })
  useLayoutEffect(() => {
    const view = board.current!
    const hide = () => {
      if (document.hidden) keep(view)
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      keep(view)
    }
  }, [board])
}
