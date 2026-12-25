import type { MouseEvent } from 'react'
import { ignoreSecondTap } from '../lib/onePress'

/** What last week or month ended without, and the offer to carry it over. */
export function Leftovers({
  count,
  from = 'week',
  onShow,
  onMove,
}: {
  count: number
  from?: 'week' | 'month'
  /** Opens last week or month. */
  onShow: () => void
  onMove: () => void
}) {
  if (!count) return null
  // Either way the offer goes, so carry on from the heading of the list.
  const taking = (take: () => void) => (e: MouseEvent<HTMLElement>) => {
    take()
    ignoreSecondTap(e)
    const list = e.currentTarget.closest('.week-left')!.parentElement!
    const heading = list.querySelector<HTMLElement>('h2')!
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
  return (
    <div className="week-left">
      <button type="button" onClick={taking(onShow)}>
        {count} left from last {from}
      </button>
      <button type="button" className="ink-link" onClick={taking(onMove)}>
        Move to this {from}
      </button>
    </div>
  )
}
