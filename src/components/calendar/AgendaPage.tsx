import { useMemo, useRef } from 'react'
import {
  useOverdueFirst,
  useRemindersInDays,
} from '../../hooks/useRemindersInDays'
import { isAhead, listDays } from '../../lib/agenda'
import { mondayOf } from '../../lib/calendarGrid'
import { parseYmd, toYmd } from '../../lib/date'
import { dashboardRange } from '../../lib/supabaseData'
import { weekPlans } from '../../lib/weekPlans'
import { AgendaDays } from './AgendaDays'
import { AgendaSearch } from './AgendaSearch'
import { FoundPlans } from './FoundPlans'
import type { PlanPage } from './pages'
import { Loading } from './Toolbar'
import { useIntoView } from './useIntoView'
import { usePlanSheet } from './usePlanSheet'
import { useTodosShown } from './useTodosShown'
import { WeekLeft } from './WeekLeft'
import './calendar.css'

/**
 * The other page of the Calendar, to read and to tick things off on: what is left to
 * do this week, and then everything that is coming. The month is where to add to it.
 */
export function AgendaPage({
  tabs,
  date,
  forTodos,
  today,
  events,
  reminders,
  ready,
  loadFailed,
  open,
  openTodos,
  onChange,
}: PlanPage) {
  const root = useRef<HTMLDivElement>(null)
  useIntoView(root)
  const now = toYmd(today)
  const day = useMemo(() => parseYmd(now), [now])
  const { start, end } = dashboardRange()
  const [shown, toggle] = useTodosShown(forTodos)
  const first = useOverdueFirst(reminders.all, today)
  const dated = useRemindersInDays(reminders.all, today, first)
  const days = useMemo(
    () => listDays(events, dated, now, end),
    [events, dated, now, end],
  )
  const monday = mondayOf(today)
  const todos = weekPlans(events, monday)
  const plans = usePlanSheet({
    events,
    reminders,
    onChange,
    show: (day, forWeek, id) => {
      if (forWeek) openTodos(day, id)
      else open(isAhead(toYmd(day), now) ? 'agenda' : 'calendar', day)
    },
  })
  const actions = {
    onOpen: (day: Date) => {
      // Going back comes to the same day in this list.
      open('agenda', day)
      open('calendar', day)
    },
    onOpenWeek: openTodos,
    onEdit: plans.edit,
    onOpenReminder: plans.openReminder,
    reminders,
  }
  return (
    <div className="cal" ref={root} data-page="agenda">
      <AgendaSearch
        tabs={tabs}
        found={(words) => (
          <FoundPlans
            words={words}
            events={events}
            dated={dated}
            start={start}
            end={end}
            today={day}
            {...actions}
          />
        )}
      >
        {ready ? (
          <>
            {todos.length > 0 && (
              <WeekLeft
                monday={monday}
                today={today}
                todos={todos}
                shown={shown}
                onToggle={toggle}
                onEdit={(event) => plans.edit(event, monday)}
              />
            )}
            <AgendaDays
              days={days}
              asked={forTodos ? '' : toYmd(date)}
              today={day}
              end={end}
              {...actions}
            />
          </>
        ) : (
          <Loading failed={loadFailed} />
        )}
      </AgendaSearch>
      {plans.sheet}
    </div>
  )
}
