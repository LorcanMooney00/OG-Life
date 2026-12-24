import { mondayOf } from '../../lib/calendarGrid'
import { addDays } from '../../lib/date'
import { weekPlans, whichWeek } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import { Icon } from '../Design'
import { Leftovers } from '../Leftovers'
import type { PlanPage } from './pages'
import type { useUpcomingWeek } from './useUpcomingWeek'
import { WeekLeft } from './WeekLeft'

/** The to-dos that last week ended without. See `Leftovers`. */
export type LeftoverTodos = {
  leftovers: CalendarEvent[]
  onMoveLeftovers: () => void
}

/** What can be done on any day of this week, over the days of Upcoming. */
export function UpcomingTodos({
  week: { monday, shown, turnTo, toggle },
  bring,
  today,
  events,
  ready,
  drafts,
  leftovers,
  onMoveLeftovers,
  onEdit,
  onAdd,
}: Pick<PlanPage, 'today' | 'events' | 'ready' | 'drafts'> &
  LeftoverTodos & {
    week: ReturnType<typeof useUpcomingWeek>
    /** Brings a part of the page into view. See `useIntoView`. */
    bring: (place: string) => void
    onEdit: (event: CalendarEvent, monday: Date) => void
    onAdd: (event: CalendarEvent) => void
  }) {
  const name = whichWeek(monday, today)
  const current = name === 'this week'
  return (
    <WeekLeft
      monday={monday}
      today={today}
      todos={weekPlans(events, monday)}
      ready={ready}
      drafts={drafts}
      shown={shown}
      onToggle={toggle}
      onEdit={(event) => onEdit(event, monday)}
      onAdd={onAdd}
      beside={
        <button
          className="cal-other-week"
          onClick={() => turnTo(current ? addDays(monday, 7) : today)}
        >
          {name === 'next week' && <Icon name="prev" size={15} />}
          {current ? 'Next week' : 'This week'}
          {name !== 'next week' && <Icon name="next" size={15} />}
        </button>
      }
    >
      {current && (
        <Leftovers
          count={leftovers.length}
          onShow={() => {
            turnTo(addDays(mondayOf(today), -7))
            // It begins under the heading, which may be far above.
            bring('.cal-left-line')
          }}
          onMove={onMoveLeftovers}
        />
      )}
    </WeekLeft>
  )
}
