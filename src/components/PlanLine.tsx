import type { ReactNode } from 'react'
import type { EventOccurrence } from '../lib/calendarOccurrences'
import { EventCheck } from './EventCheck'

/** A plan's name, kept to two lines, with its note alongside or underneath. */
export function PlanText({
  note,
  children,
}: {
  note: ReactNode
  children: string
}) {
  return (
    <span className="plan-text">
      <span className="plan-clamp">
        <span className="plan-name">{children}</span>
      </span>{' '}
      {note && <small>{note}</small>}
    </span>
  )
}

/** A plan with its box to tick, and its day or its time if it has one. */
export function PlanLine({
  plan: { event, ymd },
  when,
  note,
  fresh,
  open,
}: {
  plan: EventOccurrence
  when?: ReactNode
  note: ReactNode
  /** Added since the page opened. */
  fresh?: boolean
  open: () => void
}) {
  return (
    <EventCheck event={event} ymd={ymd}>
      <button
        className="writing-line plan-line"
        data-plan={event.id}
        data-fresh={fresh || undefined}
        onClick={open}
      >
        {when && <small>{when}</small>}
        <PlanText note={note}>{event.title}</PlanText>
      </button>
    </EventCheck>
  )
}
