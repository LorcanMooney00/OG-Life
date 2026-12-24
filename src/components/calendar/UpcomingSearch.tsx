import { useDeferredValue, useState, type ReactNode } from 'react'
import { useNewAddress } from '../../hooks/useNewAddress'
import { Icon } from '../Design'

/**
 * A line to search on, over the list. The list only steps aside for what is
 * found, so it is there again at once.
 */
export function UpcomingSearch({
  beside,
  found,
  children,
}: {
  /** Shares the line until something is written on it. */
  beside: ReactNode
  found: (words: string) => ReactNode
  children: ReactNode
}) {
  const [query, setQuery] = useState('')
  // Looking a page up can take a phone longer than typing a letter.
  const typed = query.trim()
  const lately = useDeferredValue(typed)
  const words = typed && lately
  // A day that is asked for is in the list, not in what was found.
  useNewAddress(() => setQuery(''))
  return (
    <section className="panel cal-list">
      <div className="cal-find">
        <div className="cal-search">
          <Icon name="search" size={18} />
          <input
            type="search"
            aria-label="Search plans"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {typed && (
            <button className="text-action" onClick={() => setQuery('')}>
              Clear
            </button>
          )}
        </div>
        {!typed && beside}
      </div>
      <div className="cal-pages" hidden={!!words}>
        {children}
      </div>
      {words && found(words)}
    </section>
  )
}
