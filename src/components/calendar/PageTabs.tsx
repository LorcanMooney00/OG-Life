import { Link, useLocation } from 'react-router-dom'
import { addressOf, placeAt } from '../../lib/addresses'

/**
 * The names of the two pages of the Calendar, in the same place on both. Back goes
 * to the book before this one, not from one of them to the other.
 */
export function PageTabs({
  day,
}: {
  /** The day the month is open on, unless it is today. */
  day?: string
}) {
  const { search, state } = useLocation()
  const place = placeAt(search)
  // The month waits on the day it was left on, while the agenda starts today.
  const left: string | undefined = day ?? state?.left
  const tab = (to: 'calendar' | 'agenda', name: string) => (
    <Link
      replace
      to={addressOf(to, to === 'calendar' && left ? { date: left } : {})}
      state={to === 'agenda' ? { left } : undefined}
      aria-current={place === to ? 'page' : undefined}
    >
      {name}
    </Link>
  )
  return (
    <nav className="cal-tabs" aria-label="Pages of the Calendar">
      {tab('calendar', 'Month')}
      {tab('agenda', 'Agenda')}
    </nav>
  )
}
