import { thingOn, type Dated } from '../../lib/byDay'
import { carryOver } from '../../lib/carryOver'
import { everyDay, everyWeek, isStart, specialFirst } from '../../lib/everyWeek'
import { ownerTone, useSpace } from '../../lib/space'

/**
 * What is on a day of the month: two names at the most, what is only on that
 * day first, and how many more there are. What is there every day is written
 * on the day it starts, and after that once for the month, in its key.
 */
export function DayMarks({ plans }: { plans: Dated[] }) {
  const space = useSpace()
  const named = specialFirst(plans).filter(
    (plan) => !everyDay(plan) || isStart(plan),
  )
  return (
    <span className="cal-marks" aria-hidden="true">
      {named.slice(0, 2).map((plan) => (
        <span
          className="cal-chip"
          // A reminder is for both.
          data-kind={
            'event' in plan ? ownerTone(plan.event, space) : 'together'
          }
          data-pencil={everyWeek(plan) || undefined}
          key={thingOn(plan).id}
        >
          {carryOver(thingOn(plan).title)}
        </span>
      ))}
      {named.length > 2 && (
        <span className="cal-more">+{named.length - 2} more</span>
      )}
    </span>
  )
}

/** Whose pen is whose, what the pencil is for, and what is there every day. */
export function MonthKey({ days }: { days: Map<string, Dated[]> }) {
  const { partners } = useSpace()
  const plans = [...days.values()].flat()
  const daily = new Set(
    plans.filter(everyDay).map((plan) => thingOn(plan).title),
  )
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
