import {
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from 'react'
import { useArrival } from '../../hooks/useArrival'
import { pressKey } from './byKeys'
import { byWheel } from './byWheel'
import { glide, setMover } from './glide'
import { keepView } from './keepView'
import { lookOver } from './lookOver'
import { Mover } from './mover'
import { restOf, type Push } from './rest'

/** From how near a column the board is straightened. With the page enlarged the reader
 * looks at a part of it, and stays right there. */
const nearlyOf = (usual?: number) =>
  (window.visualViewport?.scale ?? 1) > 1.05 ? 0 : usual

/** Where on the board the reader looks, and the ways to look elsewhere. */
export function useBoard() {
  const board = useRef<HTMLDivElement>(null)
  const kept = useRef<ReturnType<typeof keepView>>(null)
  const moves = useRef<Mover>(null)
  const shrunk = useRef(() => {})
  const move = (to: ScrollToOptions) =>
    glide(board.current!, () =>
      board.current!.scrollTo({ behavior: 'instant', ...to }),
    )

  useLayoutEffect(() => {
    const view = keepView(board.current!, () => shrunk.current())
    kept.current = view
    const letGo = (push: Push) => {
      const to = restOf({ ...push, nearly: nearlyOf() }, view.wall())
      mover.glide(to, push.speed)
    }
    /** Goes to what is written, or to a column that is nearly in front as well. */
    const comeToRest = (usual?: number) => {
      mover.find()
      const { at } = mover
      const nearly = nearlyOf(usual)
      const to = restOf({ from: at, at, speed: [0, 0], nearly }, view.wall())
      if (to.some((n, i) => Math.abs(n - at[i]) > 1)) mover.glide(to)
    }
    const mover = new Mover(board.current!, (by) =>
      // Keys move it bit by bit, and only the reader knows how far.
      comeToRest(by === 'keydown' ? 0 : undefined),
    )
    mover.across = view.across
    moves.current = mover
    // What is ticked off goes, and the reader may be left with an empty board.
    shrunk.current = () => {
      mover.tell()
      const isWriting = document.activeElement?.matches('input, textarea')
      if (!mover.isMoving && !isWriting) comeToRest(0)
    }
    setMover(mover, view)
    const leave = lookOver(board.current!, mover, letGo)
    const unwheel = byWheel(board.current!, mover)
    return () => {
      view.stop()
      leave()
      unwheel()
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
    move({ left: kept.current!.home(), top: 0 }),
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
    /** Brings what the sign on that side says in front of the reader, from its top. */
    follow: (way: -1 | 1) =>
      move({ left: kept.current!.beyondSign(way), top: 0 }),
  }
}
