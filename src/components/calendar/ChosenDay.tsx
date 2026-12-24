import type { RefObject } from 'react'
import { useHeld } from '../../hooks/useHeld'
import { thingOn, type Dated } from '../../lib/byDay'
import { addDays, formatClockTime, toYmd } from '../../lib/date'
import { isBegun } from '../../lib/draftLine'
import { newEvent } from '../../lib/newEvent'
import { readTime, timeIn } from '../../lib/writtenTime'
import type { CalendarEvent } from '../../types'
import { WritingLine, type Kept } from '../WritingLine'
import { DayHeading } from './DayHeading'
import { DayRow, type RowActions } from './DayRow'
import { Loading } from './Toolbar'

/** "today", "tomorrow", or the name of any other day. */
function nameOf(date: Date, today: Date) {
  const ymd = toYmd(date)
  if (ymd === toYmd(today)) return 'today'
  if (ymd === toYmd(addDays(today, 1))) return 'tomorrow'
  return date.toLocaleDateString(undefined, { weekday: 'long' })
}

/** The day that is chosen in the month: what is on it, and a line for more. */
export function ChosenDay({
  ref,
  date,
  today,
  plans,
  ready,
  loadFailed,
  drafts,
  onAdd,
  ...actions
}: RowActions & {
  ref: RefObject<HTMLDivElement | null>
  date: Date
  today: Date
  plans: Dated[]
  ready: boolean
  loadFailed: boolean
  drafts: Kept
  onAdd: (event: CalendarEvent) => void
}) {
  const ymd = toYmd(date)
  const now = toYmd(today)
  // A day that is over has no line, unless something was left on it.
  const hasLine = useHeld(
    ymd + now,
    () => ymd >= now || isBegun(drafts[0], ymd),
  )
  return (
    <div className="cal-chosen" ref={ref}>
      <DayHeading date={date} today={now} slides />
      {!ready ? (
        <Loading failed={loadFailed} />
      ) : plans.length ? (
        plans.map((plan) => (
          <DayRow key={thingOn(plan).id} on={plan} {...actions} />
        ))
      ) : (
        <p className="cal-status">No events scheduled.</p>
      )}
      <div hidden={!ready || !hasLine}>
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
