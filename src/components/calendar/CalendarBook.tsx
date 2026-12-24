import { TurningPage } from '../TurningPage'
import { AgendaPage } from './AgendaPage'
import type { LeftoverTodos } from './AgendaTodos'
import { MonthPage } from './MonthPage'
import type { PlanPage } from './pages'

/** Calendar: a month, and behind it the agenda. */
export function CalendarBook({
  isAgenda,
  arrival,
  leftovers,
  onMoveLeftovers,
  ...page
}: PlanPage &
  LeftoverTodos & {
    isAgenda: boolean
    /** Another one each time the book is opened. See `useArrival`. */
    arrival: string
  }) {
  return (
    <TurningPage page={+isAgenda}>
      {isAgenda ? (
        <AgendaPage
          key={arrival}
          leftovers={leftovers}
          onMoveLeftovers={onMoveLeftovers}
          {...page}
        />
      ) : (
        <MonthPage {...page} />
      )}
    </TurningPage>
  )
}
