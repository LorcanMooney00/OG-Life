import { useEffectEvent, useLayoutEffect, useRef } from 'react'
import { useArrival } from '../../hooks/useArrival'
import { glide, setMover } from './glide'
import { keepView, type Side } from './keepView'
import { lookOver } from './lookOver'
import { Mover } from './mover'
import { restOf, type Push } from './rest'

/** Where on the board the reader looks, and the ways to look elsewhere. */
export function useBoard() {
  const board = useRef<HTMLDivElement>(null)
  const kept = useRef<ReturnType<typeof keepView>>(null)
  const shrunk = useRef(() => {})
  const move = (to: ScrollToOptions) =>
    glide(board.current!, () =>
      board.current!.scrollTo({ behavior: 'instant', ...to }),
    )

  useLayoutEffect(() => {
    const view = keepView(board.current!, () => shrunk.current())
    kept.current = view
    const letGo = (push: Push) =>
      mover.glide(restOf(push, view.wall()), push.speed)
    /** Goes to what is written, or to a column that is nearly in front as well. */
    const comeToRest = (nearly?: number) => {
      const { at } = mover
      const to = restOf({ from: at, at, speed: [0, 0], nearly }, view.wall())
      if (to.some((n, i) => Math.abs(n - at[i]) > 1)) mover.glide(to)
    }
    const mover = new Mover(board.current!, (by) =>
      // Keys move it bit by bit, and only the reader knows how far.
      comeToRest(by === 'keydown' ? 0 : undefined),
    )
    // What is ticked off goes, and the reader may be left with an empty board.
    shrunk.current = () => {
      const isWriting = document.activeElement?.matches('input, textarea')
      if (!mover.isMoving && !isWriting) comeToRest(0)
    }
    setMover(mover, view.straight)
    const leave = lookOver(board.current!, mover, letGo)
    return () => {
      view.stop()
      leave()
      mover.stop()
      setMover()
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
      glide(board.current!, () =>
        section.scrollIntoView({
          block: 'nearest',
          inline: 'center',
          behavior: 'instant',
        }),
      ),
  }
}
