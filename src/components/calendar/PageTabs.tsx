import type { MouseEvent } from 'react'
import type { TurnPage } from './pages'

const pages = [
  ['calendar', 'Month'],
  ['agenda', 'Agenda'],
] as const

/** The names of the two pages of the Calendar, in the same place on both. */
export function PageTabs({
  isAgenda,
  onTurn,
}: {
  isAgenda: boolean
  onTurn: (to: Parameters<TurnPage>[0], tap: MouseEvent) => void
}) {
  return (
    <nav className="cal-tabs" aria-label="Pages of the Calendar">
      {pages.map(([to, name]) => (
        <button
          key={to}
          aria-current={(to === 'agenda') === isAgenda ? 'page' : undefined}
          onClick={(e) => onTurn(to, e)}
        >
          {name}
        </button>
      ))}
    </nav>
  )
}
