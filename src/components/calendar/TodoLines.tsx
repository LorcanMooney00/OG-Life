import type { ReactNode } from 'react'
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
  corner,
  children,
}: WeekOfTodos & {
  /** The corner of the page puts the pen on this line. */
  corner?: boolean
  /** What goes between the last to-do and the line. */
  children?: ReactNode
}) {
  const page = toYmd(monday)
  const canAdd = ready && page >= toYmd(mondayOf(today))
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
      <div hidden={!canAdd}>
        <WritingLine
          page={'week ' + page}
          kept={drafts}
          noun="to-do"
          placeholder={'Add something for ' + weekName(monday, today)}
          choices={weekRepeats}
          data-add-here={corner && canAdd ? '' : undefined}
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
