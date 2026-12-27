import { useLayoutEffect, type RefObject } from 'react'
import { useSpace } from '../../lib/space'
import { keepBoard } from './keepBoard'

/** Remembers the board for whoever sees it from the shelves while its page isn't open: when
 * they go to a book, and when they put the app away, as it may start with a book next time. */
export function useKeptBoard(board: RefObject<HTMLElement | null>) {
  const { me } = useSpace()
  useLayoutEffect(() => {
    const view = board.current!
    const keep = () => keepBoard(me.id, view)
    const hide = () => {
      if (document.hidden) keep()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      keep()
    }
  }, [board, me.id])
}
