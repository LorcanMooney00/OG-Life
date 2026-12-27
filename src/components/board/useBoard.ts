import {
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from 'react'
import { useArrival } from '../../hooks/useArrival'
import { pressKey, takeKeys } from './byKeys'
import { byTrackpad } from '../../lib/hands/byTrackpad'
import { byWheel } from '../../lib/hands/byWheel'
import { followMover, setMover } from './glide'
import { keepView } from './keepView'
import { letPageShrink } from '../../lib/hands/largerPage'
import { lookOver } from './lookOver'
import { Mover } from './mover'
import { sharpen } from './sharpen'
import { useKeptBoard } from './useKeptBoard'

/** How large the reader had it when they went to another book. */
let had = 1

/** Where on the board the reader looks, and the ways to look elsewhere. */
export function useBoard(isWhole: boolean) {
  const board = useRef<HTMLDivElement>(null)
  const kept = useRef<ReturnType<typeof keepView>>(null)
  const moves = useRef<Mover>(null)

  // Before anything below stops, as it is still there then.
  useKeptBoard(board, isWhole)
  useLayoutEffect(() => {
    const mover = new Mover(board.current!, had)
    const view = keepView(board.current!, mover)
    Object.assign(mover, { written: view.written, front: view.front })
    moves.current = mover
    kept.current = view
    setMover(mover, view)
    const leave = [
      followMover(view.look),
      sharpen(board.current!, mover),
      lookOver(board.current!, mover),
      byWheel(board.current!, mover),
      byTrackpad(board.current!, mover),
      takeKeys(board.current!, mover),
      letPageShrink(board.current!),
    ]
    return () => {
      had = mover.later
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
