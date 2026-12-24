import type { ReactNode } from 'react'
import { useDraftLine } from '../../hooks/useDraftLine'
import { mondayOf } from '../../lib/calendarGrid'
import { weekRepeats } from '../../lib/calendarLabels'
import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { toYmd } from '../../lib/date'
import { newEvent } from '../../lib/newEvent'
import { weekName } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import { WritingLine, type Kept } from '../WritingLine'
import { EventRow } from './EventRow'

export type WeekOfTodos = {
  monday: Date
  today: Date
  todos: EventOccurrence[]
  ready: boolean
  drafts: Kept
  onEdit: (event: CalendarEvent) => void
  onAdd: (event: CalendarEvent) => void
}

/** The to-dos of a week, one on each line, and a line to write the next on. */
export function TodoLines({
  monday,
  today,
  todos,
  ready,
  drafts,
  onEdit,
  onAdd,
  children,
}: WeekOfTodos & {
  /** What goes between the last to-do and the line. */
  children?: ReactNode
}) {
  const page = toYmd(monday)
  const thisWeek = toYmd(mondayOf(today))
  const line = useDraftLine(drafts, 'week', page, thisWeek)
  return (
    <>
      {todos.length > 0 && (
        <div className="cal-todos">
          {todos.map(({ event, ymd }) => (
            <EventRow
              key={ymd + event.id}
              event={event}
              ymd={ymd}
              onEdit={onEdit}
            />
          ))}
        </div>
      )}
      {children}
      <div hidden={!ready || page < thisWeek}>
        <WritingLine
          page={line}
          kept={drafts}
          noun="to-do"
          placeholder={'Add something for ' + weekName(monday, today)}
          choices={weekRepeats}
          onWrite={(title, recurrence) =>
            onAdd(
              newEvent({ title, eventDate: page, forWeek: true, recurrence }),
            )
          }
        />
      </div>
    </>
  )
}
