import { useMemo, useState } from 'react'
import { parseYmd, toYmd } from '../../lib/date'
import { dashboardRange } from '../../lib/supabaseData'
import { isAhead, listDays } from '../../lib/upcoming'
import { Earlier } from './DayGroup'
import { FoundPlans } from './FoundPlans'
import type { PlanPage } from './pages'
import { AddEvent, Loading } from './Toolbar'
import { UpcomingDays } from './UpcomingDays'
import { UpcomingSearch } from './UpcomingSearch'
import { usePlanSheet } from './usePlanSheet'
import './calendar.css'

/** Upcoming: everything with a date from today on, in one list. */
export function UpcomingBook({
  date,
  today,
  events,
  ready,
  loadFailed,
  open,
  onChange,
}: PlanPage) {
  const now = toYmd(today)
  const asked = toYmd(date)
  const day = useMemo(() => parseYmd(now), [now])
  const { start, end } = dashboardRange()
  const [showEarlier, setShowEarlier] = useState(asked < now)
  const all = useMemo(
    () => listDays(events, { start, end }, now),
    [events, start, end, now],
  )
  const coming = useMemo(() => all.filter(({ ymd }) => ymd >= now), [all, now])
  const gone = all.length - coming.length
  const plans = usePlanSheet({
    events,
    onChange,
    show: (day, forWeek) =>
      open(
        forWeek ? 'week' : isAhead(toYmd(day), now) ? 'upcoming' : 'calendar',
        day,
      ),
  })
  const actions = {
    onOpen: (day: Date) => {
      // Going back comes to the same day in this list.
      open('upcoming', day)
      open('calendar', day)
    },
    onAdd: plans.write,
    onEdit: plans.edit,
  }
  return (
    <div className="cal" data-book="upcoming">
      <div className="cal-toolbar">
        <h1>Upcoming</h1>
        <AddEvent ready={ready} corner onAdd={() => plans.write(today)} />
      </div>
      <UpcomingSearch
        beside={
          gone > 0 && (
            <Earlier
              days={gone}
              shown={showEarlier}
              onToggle={() => setShowEarlier(!showEarlier)}
            />
          )
        }
        found={(words) => (
          <FoundPlans
            words={words}
            events={events}
            start={start}
            end={end}
            today={day}
            onOpenWeek={(monday) => open('week', monday)}
            {...actions}
          />
        )}
      >
        {ready ? (
          <UpcomingDays
            days={showEarlier ? all : coming}
            asked={asked}
            today={day}
            end={end}
            {...actions}
          />
        ) : (
          <Loading failed={loadFailed} />
        )}
      </UpcomingSearch>
      {plans.sheet}
    </div>
  )
}
