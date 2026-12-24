import { memo, useMemo } from 'react'
import { dateFormat, parseYmd, toYmd } from '../../lib/date'
import { findPlans, type Day } from '../../lib/agenda'
import type { DatedReminder } from '../../lib/reminders'
import type { CalendarEvent } from '../../types'
import { DayGroup } from './DayGroup'
import type { DayActions } from './AgendaDays'
import { WeekGroup } from './WeekGroup'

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
        <WeekGroup
          key={toYmd(monday)}
          monday={monday}
          today={today}
          plans={plans}
          onOpenWeek={onOpenWeek}
          {...actions}
        />
      ))}
      {gone.length > 0 && <h2>Earlier</h2>}
      {list(gone)}
    </div>
  )
})
