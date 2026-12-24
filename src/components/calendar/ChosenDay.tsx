import { useState, type RefObject } from 'react'
import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { addDays, formatClockTime, toYmd } from '../../lib/date'
import { newEvent } from '../../lib/newEvent'
import { readTime, timeIn } from '../../lib/writtenTime'
import type { CalendarEvent } from '../../types'
import { WritingLine, type Drafts } from '../WritingLine'
import { DayHeading } from './DayHeading'
import { EventRow } from './EventRow'
import { Loading } from './Toolbar'

/** "today", "tomorrow", or the name of any other day. */
function nameOf(date: Date, today: Date) {
  const ymd = toYmd(date)
  if (ymd === toYmd(today)) return 'today'
  if (ymd === toYmd(addDays(today, 1))) return 'tomorrow'
  return date.toLocaleDateString(undefined, { weekday: 'long' })
}

/** The day that is chosen in the month: its plans, and a line for the next. */
export function ChosenDay({
  ref,
  date,
  today,
  plans,
  ready,
  loadFailed,
  onAdd,
  onEdit,
}: {
  ref: RefObject<HTMLDivElement | null>
  date: Date
  today: Date
  plans: EventOccurrence[]
  ready: boolean
  loadFailed: boolean
  onAdd: (event: CalendarEvent) => void
  onEdit: (event: CalendarEvent) => void
}) {
  // Half-written words wait while another day is looked at.
  const drafts = useState<Drafts>({})
  const ymd = toYmd(date)
  return (
    <div className="cal-chosen" ref={ref}>
      <DayHeading date={date} today={toYmd(today)} slides />
      {!ready ? (
        <Loading failed={loadFailed} />
      ) : plans.length ? (
        plans.map(({ event }) => (
          <EventRow key={event.id} event={event} ymd={ymd} onEdit={onEdit} />
        ))
      ) : (
        <p className="cal-status">No events scheduled.</p>
      )}
      <div hidden={!ready || ymd < toYmd(today)}>
        <WritingLine
          page={ymd}
          kept={drafts}
          noun="plan"
          placeholder={'Add something for ' + nameOf(date, today)}
          example={`Like “Dentist ${formatClockTime('15:30')}”`}
          when={timeIn}
          onWrite={(words) =>
            onAdd(newEvent({ ...readTime(words), eventDate: ymd }))
          }
        />
      </div>
    </div>
  )
}
