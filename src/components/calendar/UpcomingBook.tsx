import { useMemo, useState } from 'react'
import { byDay } from '../../lib/byDay'
import { calendarGrid } from '../../lib/calendarGrid'
import { parseYmd, toYmd } from '../../lib/date'
import { Icon } from '../Design'
import { DayGroup, Earlier } from './DayGroup'
import type { PlanPage } from './pages'
import { AddEvent, Loading } from './Toolbar'
import { usePlanSheet } from './usePlanSheet'
import './calendar.css'

/** Upcoming: everything with a date from today on, in one list. */
export function UpcomingBook({
  today,
  events,
  ready,
  loadFailed,
  open,
  onChange,
}: PlanPage) {
  const [query, setQuery] = useState('')
  const [showEarlier, setShowEarlier] = useState(false)
  const now = toYmd(today)
  const days = useMemo(() => {
    const day = parseYmd(now)
    const { start } = calendarGrid(day.getFullYear(), day.getMonth())
    const { end } = calendarGrid(day.getFullYear(), day.getMonth() + 1)
    return [...byDay(events, start, end)]
  }, [events, now])
  const words = query.trim().toLocaleLowerCase()
  const found = days
    .map(([ymd, plans]) => ({
      ymd,
      plans: plans.filter(({ event }) =>
        (event.title + ' ' + event.notes).toLocaleLowerCase().includes(words),
      ),
    }))
    .filter(({ plans }) => plans.length)
  const coming = found.filter(({ ymd }) => ymd >= now)
  const gone = found.length - coming.length
  const plans = usePlanSheet({
    events,
    onChange,
    show: (day, forWeek) => open(forWeek ? 'week' : 'upcoming', day),
  })
  return (
    <div className="cal" data-book="upcoming">
      <div className="cal-toolbar">
        <h1>Upcoming</h1>
        <AddEvent ready={ready} corner onAdd={() => plans.write(today)} />
      </div>
      <section className="panel cal-list">
        <div className="cal-search">
          <Icon name="search" size={18} />
          <input
            type="search"
            aria-label="Search plans"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {words && (
            <button className="text-action" onClick={() => setQuery('')}>
              Clear
            </button>
          )}
        </div>
        {!ready ? (
          <Loading failed={loadFailed} />
        ) : (
          <div>
            {!words && gone > 0 && (
              <Earlier
                days={gone}
                shown={showEarlier}
                onToggle={() => setShowEarlier(!showEarlier)}
              />
            )}
            {(words || showEarlier ? found : coming).map(
              ({ ymd, plans: on }) => (
                <DayGroup
                  key={ymd}
                  date={parseYmd(ymd)}
                  today={today}
                  plans={on}
                  onOpen={(day) => open('calendar', day)}
                  onAdd={plans.write}
                  onEdit={plans.edit}
                />
              ),
            )}
            {!found.length && (
              <div className="empty-state" role="status">
                <p>{words ? 'No matching plans.' : 'Nothing planned yet.'}</p>
              </div>
            )}
          </div>
        )}
      </section>
      {plans.sheet}
    </div>
  )
}
