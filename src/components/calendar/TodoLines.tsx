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
  onEdit: (event: CalendarEvent) => void
  onAdd: (event: CalendarEvent) => void
}

/** The to-dos of a week, one on each line, and a line to write the next on. */
export function TodoLines({
  monday,
  today,
  todos,
  ready,
  onEdit,
  onAdd,
  kept,
  corner,
  children,
}: WeekOfTodos & {
  /** Half-written words wait here while another week is looked at. */
  kept: Kept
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
      {/* Only hidden, so that half-written words are there on the way back. */}
      <div hidden={!canAdd}>
        <WritingLine
          page={page}
          kept={kept}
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
