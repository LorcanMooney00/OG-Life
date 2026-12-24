import { memo, useMemo } from 'react'
import { addDays, dateFormat, parseYmd, toYmd } from '../../lib/date'
import { findPlans, type Day } from '../../lib/upcoming'
import { weekDates, weekLabel } from '../../lib/weekPlans'
import type { DatedReminder } from '../../lib/reminders'
import type { CalendarEvent } from '../../types'
import { DayGroup } from './DayGroup'
import { EventRow } from './EventRow'
import type { DayActions } from './UpcomingDays'

const dayAndMonth = dateFormat({
  day: 'numeric',
  month: 'long',
})
const always = () => true

/** What a search has found: each of them once, and what is next first. */
export const FoundPlans = memo(function FoundPlans({
  words,
  events,
  dated,
  start,
  end,
  today,
  onOpenWeek,
  ...actions
}: DayActions & {
  words: string
  events: CalendarEvent[]
  dated: DatedReminder[]
  /** The first and last day of what is loaded. */
  start: string
  end: string
  today: Date
  onOpenWeek: (monday: Date) => void
}) {
  const now = toYmd(today)
  const { coming, anyDay, gone } = useMemo(
    () => findPlans(events, dated, words, { start, end }, now),
    [events, dated, words, start, end, now],
  )
  const count = [...coming, ...anyDay, ...gone].flatMap((o) => o.plans).length
  const list = (days: Day[]) =>
    days.map(({ ymd, plans }) => (
      <DayGroup
        key={ymd}
        date={parseYmd(ymd)}
        today={today}
        plans={plans}
        named
        often={always}
        {...actions}
      />
    ))
  return (
    <div className="cal-found">
      <p role="status" className={count ? 'sr-only' : 'cal-end'}>
        {count
          ? count + ' found'
          : `Nothing found for “${words}” from ${dayAndMonth(
              parseYmd(start),
            )} to ${dayAndMonth(parseYmd(end))}.`}
      </p>
      {list(coming)}
      {anyDay.map(({ monday, plans }) => (
        <section
          key={toYmd(monday)}
          className="cal-group"
          data-past={toYmd(addDays(monday, 6)) < now || undefined}
        >
          <button
            className="cal-date"
            aria-label={'Show ' + weekLabel(monday)}
            onClick={() => onOpenWeek(monday)}
          >
            <span className="cal-stamp">
              <small>Any day,</small> {weekDates(monday)}
            </span>
          </button>
          <div className="cal-todos">
            {plans.map(({ event, ymd }) => (
              <EventRow
                key={event.id}
                event={event}
                ymd={ymd}
                often
                onEdit={() => actions.onEdit(event, monday)}
              />
            ))}
          </div>
        </section>
      ))}
      {gone.length > 0 && <h2>Earlier</h2>}
      {list(gone)}
    </div>
  )
})
