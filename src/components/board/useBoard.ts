import { useEffectEvent, useLayoutEffect, useRef } from 'react'
import { useArrival } from '../../hooks/useArrival'
import { dragByMouse } from './dragByMouse'
import { glide } from './glide'
import { keepView, type Side } from './keepView'
import { straighten } from './straighten'

/** Where on the board the reader looks, and the ways to look elsewhere. */
export function useBoard() {
  const board = useRef<HTMLDivElement>(null)
  const kept = useRef<ReturnType<typeof keepView>>(null)
  const move = (to: ScrollToOptions) =>
    glide(board.current!, (behavior) =>
      board.current!.scrollTo({ behavior, ...to }),
    )

  useLayoutEffect(() => {
    const view = keepView(board.current!)
    kept.current = view
    const letGo = dragByMouse(board.current!, view.nearest)
    const leave = straighten(board.current!, view.stops)
    return () => {
      view.stop()
      letGo()
      leave()
    }
  }, [])
  // Before it is painted, and before anything new on it is brought into view.
  useLayoutEffect(() => kept.current!.settle())

  // Picked while it is open, it starts again, as any book does.
  const arrival = useArrival()
  const opened = useRef(arrival)
  const startAgain = useEffectEvent(() =>
    move({ left: kept.current!.stopOf('middle'), top: 0 }),
  )
  useLayoutEffect(() => {
    if (opened.current === arrival) return
    opened.current = arrival
    startAgain()
  }, [arrival])

  return {
    board,
    /** Brings that side of the board in front of the reader. */
    lookAt: (side: Side) => move({ left: kept.current!.stopOf(side) }),
    /** Moves it until a section is in sight, or as much of it as there is room for. */
    show: (section: Element) =>
      glide(board.current!, (behavior) =>
        section.scrollIntoView({
          block: 'nearest',
          inline: 'center',
          behavior,
        }),
      ),
  }
}
