import {
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from 'react'
import { useArrival } from '../../hooks/useArrival'
import { pressKey } from './byKeys'
import { byWheel } from './byWheel'
import { followMover, setMover } from './glide'
import { keepView } from './keepView'
import { lookOver } from './lookOver'
import { Mover } from './mover'

/** Where on the board the reader looks, and the ways to look elsewhere. */
export function useBoard() {
  const board = useRef<HTMLDivElement>(null)
  const kept = useRef<ReturnType<typeof keepView>>(null)
  const moves = useRef<Mover>(null)

  useLayoutEffect(() => {
    const mover = new Mover(board.current!)
    const view = keepView(board.current!, mover)
    Object.assign(mover, { written: view.written, front: view.front })
    moves.current = mover
    kept.current = view
    setMover(mover, view)
    const leave = [
      followMover(view.look),
      lookOver(board.current!, mover),
      byWheel(board.current!, mover),
    ]
    return () => {
      view.stop()
      for (const stop of leave) stop()
      mover.stop()
      setMover()
    }
  }, [])
  // Before it is painted, and before anything new on it is brought into view.
  useLayoutEffect(() => kept.current!.settle())

  // Picked while it is open, it starts again, as any book does: at Goals, and as large as
  // usual.
  const arrival = useArrival()
  const opened = useRef(arrival)
  const startAgain = useEffectEvent(() =>
    moves.current!.goTo(kept.current!.home()),
  )
  useLayoutEffect(() => {
    if (opened.current === arrival) return
    opened.current = arrival
    startAgain()
  }, [arrival])

  return {
    board,
    /** Moves it by a key, if that is what it is for. */
    press: (e: KeyboardEvent) => pressKey(e, board.current!, moves.current!),
  }
}
