import { useState } from 'react'
import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { addDays, toYmd } from '../../lib/date'
import { newEvent } from '../../lib/newEvent'
import type { CalendarEvent } from '../../types'
import { WritingLine, type Drafts } from '../WritingLine'
import { DayHeading } from './DayHeading'
import { EventRow } from './EventRow'

/** "today", "tomorrow", or the name of any other day. */
function nameOf(date: Date, today: Date) {
  const ymd = toYmd(date)
  if (ymd === toYmd(today)) return 'today'
  if (ymd === toYmd(addDays(today, 1))) return 'tomorrow'
  return date.toLocaleDateString(undefined, { weekday: 'long' })
}

/** The day that is chosen in the month: its plans, and a line for the next. */
export function ChosenDay({
  date,
  today,
  plans,
  onAdd,
  onEdit,
}: {
  date: Date
  today: Date
  plans: EventOccurrence[]
  onAdd: (event: CalendarEvent) => void
  onEdit: (event: CalendarEvent) => void
}) {
  // Half-written words wait while another day is looked at.
  const drafts = useState<Drafts>({})
  const ymd = toYmd(date)
  return (
    <>
      <DayHeading date={date} today={toYmd(today)} slides />
      {plans.map(({ event }) => (
        <EventRow key={event.id} event={event} ymd={ymd} onEdit={onEdit} />
      ))}
      {!plans.length && <p className="cal-status">No events scheduled.</p>}
      <div hidden={ymd < toYmd(today)}>
        <WritingLine
          page={ymd}
          kept={drafts}
          noun="plan"
          placeholder={'Add something for ' + nameOf(date, today)}
          onWrite={(title) => onAdd(newEvent({ title, eventDate: ymd }))}
        />
      </div>
    </>
  )
}
