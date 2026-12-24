import { useEffect, useRef } from 'react'
import { TurningPage } from '../TurningPage'
import { AgendaPage } from './AgendaPage'
import type { LeftoverTodos } from './AgendaTodos'
import { MonthPage } from './MonthPage'
import type { PlanPage, TurnPage } from './pages'
import { PageTabs } from './PageTabs'

/** Calendar: a month, and behind it the agenda. */
export function CalendarBook({
  isAgenda,
  arrival,
  turnPage,
  leftovers,
  onMoveLeftovers,
  ...rest
}: Omit<PlanPage, 'tabs'> &
  LeftoverTodos & {
    isAgenda: boolean
    /** Another one each time the book is opened. See `useArrival`. */
    arrival: string
    turnPage: TurnPage
  }) {
  // The name that was pressed goes with its page. With a keyboard, the one on the next
  // page takes over.
  const byKey = useRef(false)
  useEffect(() => {
    if (byKey.current)
      document.querySelector<HTMLElement>('.cal-tabs [aria-current]')!.focus()
    byKey.current = false
  }, [isAgenda])
  const tabs = (
    <PageTabs
      isAgenda={isAgenda}
      onTurn={(to, tap) => {
        byKey.current = !tap.detail
        turnPage(to)
      }}
    />
  )
  const page = { ...rest, tabs }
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
