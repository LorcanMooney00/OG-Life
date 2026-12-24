import { useEffect, useEffectEvent, useState } from 'react'
import type { Goal } from '../../lib/goals'
import { ignoreSecondTap } from '../../lib/onePress'
import { leaveOldPages, oldPages } from '../../lib/personalPages'
import { useSpace } from '../../lib/space'
import { focusHeading } from './focusHeading'
import '../../books/goals-old-pages.css'

/** Offers to bring over what is still in this device's old Personal book. */
export function OldPages({
  goals,
  onBring,
}: {
  goals: Goal[]
  onBring: (goals: Goal[]) => void
}) {
  const { me } = useSpace()
  const [old, setOld] = useState(() => oldPages(me.id))
  // Those that are here have been brought over. Undo makes it an offer again.
  const here = new Set(goals.map(({ id }) => id))
  const brought = old.some(({ id }) => here.has(id))
  // Still here the next time the book is opened, so there is no need to ask
  // again, not even once they are all erased.
  const settle = useEffectEvent(() => {
    if (brought) leaveOldPages(me.id)
  })
  useEffect(() => {
    // Not while Undo can still take it back.
    const later = window.setTimeout(() => settle(), 8000)
    return () => window.clearTimeout(later)
  }, [])
  if (!old.length || brought) return null
  // Either way the offer goes, so carry on from the first heading.
  const answering = (answer: () => void) => () => {
    answer()
    ignoreSecondTap()
    focusHeading()
  }
  return (
    <div className="week-left old-pages">
      <p>
        Your old Personal book is only on this device. Bring it over to keep it
        with your account, still just for you.
      </p>
      <button
        type="button"
        onClick={answering(() => {
          leaveOldPages(me.id)
          setOld([])
        })}
      >
        No thanks
      </button>
      <button
        type="button"
        className="ink-link"
        onClick={answering(() => onBring(old))}
      >
        Bring it over
      </button>
    </div>
  )
}
