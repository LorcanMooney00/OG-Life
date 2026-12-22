import type { ReactNode } from 'react'
import { useSpace } from '../lib/space'
import { tickId } from '../lib/eventChecks'
import { haptic } from '../lib/haptics'
import type { CalendarEvent } from '../types'

// Margin's GoalRow mark, with a separate hit target so the title still opens the event.
export function EventCheck({
  event,
  ymd,
  children,
}: {
  event: CalendarEvent
  ymd: string
  children: ReactNode
}) {
  const { ticks, setTicked } = useSpace()
  const id = tickId(event, ymd)
  const checked = ticks.has(id)
  function toggle() {
    setTicked([id], event.title, !checked)
    haptic(checked ? 'light' : 'success')
  }
  return (
    <div className="event-line" data-checked={checked || undefined}>
      <button
        type="button"
        className="event-check"
        role="checkbox"
        aria-checked={checked}
        aria-label={event.title}
        onClick={toggle}
      >
        <TickMark />
      </button>
      {children}
    </div>
  )
}

export function TickMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path
        d="M3.6 5.1 19.5 4.4 20 20.1 4.1 20.6Z"
        stroke="var(--muted)"
        strokeWidth="1.5"
      />
      <path
        d="m6.8 12.1 4.3 4.6Q16 9 22 2.8"
        pathLength="1"
        stroke="var(--pine)"
        strokeWidth="2.3"
      />
    </svg>
  )
}
