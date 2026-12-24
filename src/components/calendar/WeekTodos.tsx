import { useState } from 'react'
import { mondayOf } from '../../lib/calendarGrid'
import { weekRepeats } from '../../lib/calendarLabels'
import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { addDays, toYmd } from '../../lib/date'
import { newEvent } from '../../lib/newEvent'
import { useSpace } from '../../lib/space'
import { countDone, weekDates, weekName } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import { Leftovers } from '../Leftovers'
import { Count, Tally } from '../Tally'
import { WritingLine, type Drafts } from '../WritingLine'
import { EventRow } from './EventRow'

/** What there is to do on any day of a week, with a line to write the next on. */
export function WeekTodos({
  monday,
  today,
  todos,
  ready,
  leftovers,
  onMoveLeftovers,
  onOpen,
  onEdit,
  onAdd,
  onAsk,
}: {
  monday: Date
  today: Date
  todos: EventOccurrence[]
  ready: boolean
  leftovers: CalendarEvent[]
  onMoveLeftovers: () => void
  /** Opens the week that a day is in. */
  onOpen: (date: Date) => void
  onEdit: (event: CalendarEvent) => void
  onAdd: (event: CalendarEvent) => void
  /** Opens a form for something to do this week. */
  onAsk: () => void
}) {
  const { ticks } = useSpace()
  // Half-written words wait while another week is looked at.
  const drafts = useState<Drafts>({})
  const page = toYmd(monday)
  const name = weekName(monday, today)
  const done = countDone(todos, ticks)
  const over = page < toYmd(mondayOf(today))
  const canAdd = ready && !over
  return (
    <div className="cal-week">
      <div className="chapter" key={page}>
        <h2 className="cal-range">
          {name[0].toUpperCase() + name.slice(1)}{' '}
          <small>{weekDates(monday, 'short')}</small>
        </h2>
        {todos.length > 0 && (
          <>
            <Tally done={done} total={todos.length} label="To-dos done" />
            <Count done={done} total={todos.length} />
          </>
        )}
      </div>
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
      {name === 'this week' && (
        <Leftovers
          count={leftovers.length}
          onShow={() => onOpen(addDays(monday, -7))}
          onMove={onMoveLeftovers}
        />
      )}
      {/* Only hidden, so that half-written words are there on the way back. */}
      <div hidden={!canAdd}>
        <WritingLine
          page={page}
          kept={drafts}
          noun="to-do"
          placeholder={'Add something for ' + name}
          choices={weekRepeats}
          data-add-here={canAdd ? '' : undefined}
          onWrite={(title, recurrence) =>
            onAdd(
              newEvent({ title, eventDate: page, forWeek: true, recurrence }),
            )
          }
        />
      </div>
      {/* A week that is over takes nothing more, so the corner adds to this one. */}
      {ready && over && <button hidden data-add-here="" onClick={onAsk} />}
    </div>
  )
}
