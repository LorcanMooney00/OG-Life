import type { EventOccurrence } from '../lib/calendarOccurrences'
import { everyWeek, specialFirst } from '../lib/everyWeek'
import { ownerTone, useSpace } from '../lib/space'

/**
 * What is on a day of the month. Where there is room it is written out. On a
 * phone each person with a plan makes one stroke, whatever number they have.
 */
export function DayMarks({ plans }: { plans: EventOccurrence[] }) {
  const space = useSpace()
  const marks = specialFirst(plans)
  const kinds = marks.map(({ event }) => ownerTone(event, space))
  return (
    <span className="cal-marks" aria-hidden="true">
      {marks.map((plan, i) => (
        <span
          className="cal-chip"
          data-kind={kinds[i]}
          data-pencil={everyWeek(plan) || undefined}
          data-again={kinds.indexOf(kinds[i]) < i || undefined}
          key={plan.event.id}
        >
          {plan.event.title}
        </span>
      ))}
      {marks.length > 2 && (
        <span className="cal-more">+{marks.length - 2} more</span>
      )}
    </span>
  )
}

/** Whose pen is whose, and what the pencil is for. */
export function MonthKey({ days }: { days: Map<string, EventOccurrence[]> }) {
  const { partners } = useSpace()
  return (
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
      {[...days.values()].some((plans) => plans.some(everyWeek)) && (
        <span data-pencil="">Every week</span>
      )}
    </div>
  )
}
