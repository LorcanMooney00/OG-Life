import { useState, type RefObject } from 'react'
import type { PlannerChange } from '../lib/outbox'
import { invertChange } from '../lib/planner'
import { useSpace } from '../lib/space'
import { UndoSlip } from './UndoSlip'

type Done = {
  id: number
  /** Cut short where there is no room for all of it. */
  words: string
  /** What happened to it, after its name. This is always there in full. */
  what?: string
} & (
  | {
      change: PlannerChange
      /** Deleting an event also deletes its ticks. */
      ticks?: string[]
    }
  /** A page of Notes that was torn out. */
  | { putBack: () => void }
)

/** For the keyboard, as the button is gone once it is pressed. */
function carryOnFrom(page: HTMLElement) {
  page.tabIndex = -1
  page.focus({ preventScroll: true })
}

/** What was done last, and the slip that offers to take it back. */
export function useUndoSlip({
  page,
  commit,
  capture,
}: {
  page: RefObject<HTMLElement | null>
  commit: (change: PlannerChange) => void
  /** Called before things in Shopping change their places. */
  capture: () => void
}) {
  const { setTicked } = useSpace()
  const [done, setDone] = useState<Done | null>(null)

  function takeBack(done: Done) {
    if ('putBack' in done) done.putBack()
    else {
      const change = invertChange(done.change)
      if (change.kind === 'shopping') capture()
      commit(change)
      if (done.ticks?.length) setTicked(done.ticks, done.words, true)
    }
    setDone(null)
    carryOnFrom(page.current!)
  }

  return {
    clear: () => setDone(null),
    offer: (words: string, change: PlannerChange | null) =>
      setDone(change && { id: Date.now(), words, change }),
    offerDeleted: (
      name: string,
      change: PlannerChange | null,
      ticks?: string[],
    ) =>
      setDone(
        change && {
          id: Date.now(),
          words: name,
          what: 'deleted',
          change,
          ticks,
        },
      ),
    offerPutBack: (name: string, putBack: () => void) =>
      setDone({ id: Date.now(), words: name, what: 'torn out', putBack }),
    slip: done && (
      <UndoSlip
        key={done.id}
        seconds={'putBack' in done ? 9 : 7}
        onUndo={() => takeBack(done)}
        onGone={() => setDone(null)}
      >
        <span>{done.words}</span> {done.what}
      </UndoSlip>
    ),
  }
}
