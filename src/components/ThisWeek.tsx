import { Fragment, useEffect, useEffectEvent, useState } from 'react'
import { mondayOf } from '../lib/calendarGrid'
import { details, weekRepeats } from '../lib/calendarLabels'
import type { EventOccurrence } from '../lib/calendarOccurrences'
import { addDays, toYmd } from '../lib/date'
import { tickId } from '../lib/eventChecks'
import { newEvent } from '../lib/newEvent'
import { attendee, useSpace } from '../lib/space'
import { countDone, weekPlans } from '../lib/weekPlans'
import type { CalendarEvent } from '../types'
import type { OpenBook } from './calendar/pages'
import { Icon } from './Design'
import { Leftovers } from './Leftovers'
import { PlanLine } from './PlanLine'
import { Count, Tally } from './Tally'
import { WritingLine } from './WritingLine'

/** The newest ticks can arrive a moment after the page has opened. */
const OPENING_MS = 3_000
/** Coming back after this long is opening it again. */
const AWAY_MS = 300_000

const isDone = (ticks: ReadonlySet<string>, { event, ymd }: EventOccurrence) =>
  ticks.has(tickId(event, ymd))

/**
 * What is left to do comes before what is done, as things stood when the page
 * opened. After that a tick moves nothing, and anything new goes at the end.
 * A new week, or the first ticks a phone ever gets, open it afresh.
 */
function useWeekOrder(todos: EventOccurrence[], week: string) {
  const { ticks, ticksShared } = useSpace()
  const page = week + ticksShared
  const [opened, setOpened] = useState<{
    page: string
    ids: Set<string>
    ticks: ReadonlySet<string>
  } | null>(null)
  const settled = opened?.page === page ? opened : null
  const opening = !settled
  const settle = useEffectEvent(() =>
    setOpened({ page, ids: new Set(todos.map((o) => o.event.id)), ticks }),
  )
  useEffect(() => {
    if (!opening) return
    const timer = window.setTimeout(settle, OPENING_MS)
    // However soon something is pressed, it must not move away.
    document.addEventListener('click', settle, true)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('click', settle, true)
    }
  }, [opening])
  useEffect(() => {
    let hiddenAt = 0
    const look = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (Date.now() - hiddenAt > AWAY_MS) setOpened(null)
    }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])

  const isNew = (o: EventOccurrence) =>
    !!settled && !settled.ids.has(o.event.id)
  const place = (o: EventOccurrence) =>
    isNew(o) ? 2 : Number(isDone(settled?.ticks ?? ticks, o))
  const order = [...todos].sort((a, b) => place(a) - place(b))
  return {
    isNew,
    // Room for all there usually is, with what is done still there to see.
    shown: order.filter((o, i) => isNew(o) || i < 8),
  }
}

/** What there is to do on any day of the week. */
export function ThisWeek({
  today,
  events,
  leftovers,
  onMoveLeftovers,
  onAddEvent,
  openBook,
}: {
  today: Date
  events: CalendarEvent[]
  leftovers: CalendarEvent[]
  onMoveLeftovers: () => void
  onAddEvent: (event: CalendarEvent) => void
  openBook: OpenBook
}) {
  const space = useSpace()
  const monday = toYmd(mondayOf(today))
  const todos = weekPlans(events, today)
  const { shown, isNew } = useWeekOrder(todos, monday)
  const more = todos.filter(
    (o) => !shown.includes(o) && !isDone(space.ticks, o),
  ).length
  const done = countDone(todos, space.ticks)
  const openWeek = () => openBook('week', today)

  return (
    <section className="week-ahead">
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
        onShow={() => openBook('week', addDays(today, -7))}
        onMove={onMoveLeftovers}
      />
      <WritingLine
        page="week"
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
          onClick={() => openBook('week', addDays(today, 1))}
        >
          Plan next week
        </button>
      )}
    </section>
  )
}
