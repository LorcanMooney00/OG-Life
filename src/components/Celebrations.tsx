import type { findUpcomingAnniversaries } from '../lib/calendarOccurrences'
import { anniversaryCountdownLabel } from '../lib/date'
import { Flag } from './board/Flag'
import { PlanText } from './PlanLine'

/** Birthdays and anniversaries of the days to come, if there are any. */
export function Celebrations({
  on,
  openDay,
}: {
  on: ReturnType<typeof findUpcomingAnniversaries>
  openDay: (day: Date) => void
}) {
  if (!on.length) return null
  return (
    <section>
      <Flag to="left">Celebrations</Flag>
      <h2>
        <span className="underlined">Celebrations</span>
      </h2>
      {on.map(({ occurrence, daysUntil, yearsSince }) => (
        <button
          key={occurrence.event.id + occurrence.ymd}
          className="writing-line"
          onClick={() => openDay(occurrence.date)}
        >
          <PlanText
            note={
              <>
                {anniversaryCountdownLabel(daysUntil)}
                {yearsSince > 0
                  ? ' · ' +
                    yearsSince +
                    (yearsSince === 1 ? ' year' : ' years')
                  : ''}
              </>
            }
          >
            {occurrence.event.title}
          </PlanText>
        </button>
      ))}
    </section>
  )
}
