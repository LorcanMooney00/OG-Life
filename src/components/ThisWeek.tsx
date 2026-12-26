import { Fragment } from 'react'
import { useDraftLine } from '../hooks/useDraftLine'
import { useLeftFirst } from '../hooks/useLeftFirst'
import { useSinceOpening } from '../hooks/useSinceOpening'
import { mondayOf } from '../lib/calendarGrid'
import { details, weekRepeats } from '../lib/calendarLabels'
import { addDays, toYmd } from '../lib/date'
import { isBegun } from '../lib/draftLine'
import { tickId } from '../lib/eventChecks'
import { newEvent } from '../lib/newEvent'
import { attendee, useSpace } from '../lib/space'
import { countDone, weekPlans } from '../lib/weekPlans'
import type { CalendarEvent } from '../types'
import type { OpenTodos } from './calendar/pages'
import { Icon } from './Design'
import { Leftovers } from './Leftovers'
import { PlanLine } from './PlanLine'
import { Count, Tally } from './Tally'
import { WritingLine, type Kept } from './WritingLine'

/** What there is to do on any day of the week, if anything. */
export function ThisWeek({
  today,
  events,
  leftovers,
  drafts,
  onMoveLeftovers,
  onAddEvent,
  openTodos,
}: {
  today: Date
  events: CalendarEvent[]
  leftovers: CalendarEvent[]
  drafts: Kept
  onMoveLeftovers: () => void
  onAddEvent: (event: CalendarEvent) => void
  openTodos: OpenTodos
}) {
  const space = useSpace()
  const monday = toYmd(mondayOf(today))
  const todos = weekPlans(events, today)
  const { shown, isNew, more } = useLeftFirst(
    todos,
    // The first ticks a phone ever gets open it afresh, as a new week does.
    monday + space.ticksShared,
    ({ event }) => event.id,
    ({ event, ymd }) => space.ticks.has(tickId(event, ymd)),
  )
  // It is the same line as in the month.
  const line = useDraftLine(drafts, 'week', monday, monday)
  const begun = useSinceOpening(isBegun(drafts[0], line))
  if (!todos.length && !leftovers.length && !begun) return null
  const done = countDone(todos, space.ticks)
  const openWeek = () => openTodos(today)

  return (
    <section className="week-ahead" data-pen="blue">
      <div className="week-heading">
        <h2>
          <button className="chapter" onClick={openWeek}>
            <span className="underlined">This week</span>{' '}
            <Icon name="next" size={16} />
          </button>
        </h2>
        {todos.length > 0 && (
          <Fragment key={monday}>
            <div className="tally-room">
              <Tally done={done} total={todos.length} label="To-dos done" />
            </div>
            <Count done={done} total={todos.length} />
          </Fragment>
        )}
      </div>
      {shown.map((o) => (
        <PlanLine
          key={o.ymd + o.event.id}
          plan={o}
          note={details(
            o.event,
            space.partners.length > 0 &&
              !!o.event.assignedTo &&
              attendee(o.event, space),
          )}
          fresh={isNew(o)}
          open={openWeek}
        />
      ))}
      {more > 0 && (
        <button className="ink-link" onClick={openWeek}>
          See {more} more this week
        </button>
      )}
      <Leftovers
        count={leftovers.length}
        onShow={() => openTodos(addDays(today, -7))}
        onMove={onMoveLeftovers}
      />
      <WritingLine
        page={line}
        kept={drafts}
        noun="to-do"
        placeholder="Add something for this week"
        choices={weekRepeats}
        onWrite={(title, recurrence) =>
          onAddEvent(
            newEvent({ title, eventDate: monday, forWeek: true, recurrence }),
          )
        }
      />
      {today.getDay() === 0 && (
        <button
          className="ink-link"
          onClick={() => openTodos(addDays(today, 1))}
        >
          Plan next week
        </button>
      )}
    </section>
  )
}
