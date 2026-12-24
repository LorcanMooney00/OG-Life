import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { carryOver } from '../../lib/carryOver'
import { everyDay, everyWeek, specialFirst } from '../../lib/everyWeek'
import { ownerTone, useSpace } from '../../lib/space'

/**
 * What is on a day of the month: two names at the most, what is only on that
 * day first, and how many more there are. What is there every day is written
 * on the day it starts, and after that once for the month, in its key.
 */
export function DayMarks({ plans }: { plans: EventOccurrence[] }) {
  const space = useSpace()
  const named = specialFirst(plans).filter(
    (plan) => !everyDay(plan) || plan.ymd === plan.event.eventDate,
  )
  return (
    <span className="cal-marks" aria-hidden="true">
      {named.slice(0, 2).map((plan) => (
        <span
          className="cal-chip"
          data-kind={ownerTone(plan.event, space)}
          data-pencil={everyWeek(plan) || undefined}
          key={plan.event.id}
        >
          {carryOver(plan.event.title)}
        </span>
      ))}
      {named.length > 2 && (
        <span className="cal-more">+{named.length - 2} more</span>
      )}
    </span>
  )
}

/** Whose pen is whose, what the pencil is for, and what is there every day. */
export function MonthKey({ days }: { days: Map<string, EventOccurrence[]> }) {
  const { partners } = useSpace()
  const plans = [...days.values()].flat()
  const daily = new Set(plans.filter(everyDay).map(({ event }) => event.title))
  return (
    <>
      <div className="cal-key">
        {partners.length > 0 && (
          <>
            <span data-kind="together">Together</span>
            <span data-kind="self">You</span>
            <span data-kind="partner">
              {partners.length > 1 ? 'Partners' : partners[0].name}
            </span>
          </>
        )}
        {plans.some((plan) => everyWeek(plan) && !everyDay(plan)) && (
          <span data-pencil="">Every week</span>
        )}
      </div>
      {daily.size > 0 && (
        <p className="cal-every-day">Every day: {[...daily].join(', ')}</p>
      )}
    </>
  )
}
