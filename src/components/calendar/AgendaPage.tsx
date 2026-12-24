import { useMemo, useRef, useState } from 'react'
import {
  useOverdueFirst,
  useRemindersInDays,
} from '../../hooks/useRemindersInDays'
import { parseYmd, toYmd } from '../../lib/date'
import { dashboardRange } from '../../lib/supabaseData'
import { isAhead, listDays } from '../../lib/agenda'
import { Earlier } from './DayGroup'
import { FoundPlans } from './FoundPlans'
import type { PlanPage } from './pages'
import { PageTabs } from './PageTabs'
import { AddHere, Loading } from './Toolbar'
import { AgendaDays } from './AgendaDays'
import { AgendaSearch } from './AgendaSearch'
import { AgendaTodos, type LeftoverTodos } from './AgendaTodos'
import { useIntoView } from './useIntoView'
import { usePlanSheet } from './usePlanSheet'
import { useAgendaWeek } from './useAgendaWeek'
import './calendar.css'

/**
 * The other page of the Calendar: what there is to do this week, and then everything
 * with a date from today on, in one list.
 */
export function AgendaPage({
  date,
  forTodos,
  today,
  events,
  reminders,
  ready,
  loadFailed,
  drafts,
  leftovers,
  onMoveLeftovers,
  open,
  openTodos,
  onChange,
}: PlanPage & LeftoverTodos) {
  const root = useRef<HTMLDivElement>(null)
  const bring = useIntoView(root)
  const now = toYmd(today)
  const asked = forTodos ? '' : toYmd(date)
  const day = useMemo(() => parseYmd(now), [now])
  const { start, end } = dashboardRange()
  const week = useAgendaWeek({ date, forTodos, today })
  const [showEarlier, setShowEarlier] = useState(!!asked && asked < now)
  const first = useOverdueFirst(reminders.all, today)
  const dated = useRemindersInDays(reminders.all, today, first)
  const all = useMemo(
    () => listDays(events, dated, { start, end }, now),
    [events, dated, start, end, now],
  )
  const coming = useMemo(() => all.filter(({ ymd }) => ymd >= now), [all, now])
  const gone = all.length - coming.length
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
    onAdd: plans.write,
    onEdit: plans.edit,
    onOpenReminder: plans.openReminder,
    reminders,
  }
  return (
    <div className="cal" ref={root} data-page="agenda">
      <div className="cal-toolbar">
        <h1>Agenda</h1>
        <PageTabs />
        <AddHere ready={ready} onAdd={() => plans.write(today)} />
      </div>
      <AgendaSearch
        beside={
          gone > 0 && (
            <Earlier
              days={gone}
              shown={showEarlier}
              onToggle={() => {
                setShowEarlier(!showEarlier)
                if (!showEarlier) bring('.cal-ahead h2')
              }}
            />
          )
        }
        found={(words) => (
          <FoundPlans
            words={words}
            events={events}
            dated={dated}
            start={start}
            end={end}
            today={day}
            onOpenWeek={openTodos}
            {...actions}
          />
        )}
      >
        {ready ? (
          <>
            <AgendaTodos
              week={week}
              bring={bring}
              today={today}
              events={events}
              ready={ready}
              drafts={drafts}
              leftovers={leftovers}
              onMoveLeftovers={onMoveLeftovers}
              onEdit={plans.edit}
              onAdd={plans.add}
            />
            <AgendaDays
              days={showEarlier ? all : coming}
              asked={asked}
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
