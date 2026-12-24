import { useDeferredValue, useState, type ReactNode } from 'react'
import { useNewAddress } from '../../hooks/useNewAddress'
import { Icon } from '../Design'

/**
 * The top of the agenda, with a place to search beside the names of the pages, and the
 * list. The list only steps aside for what is found, so it is there again at once.
 */
export function AgendaSearch({
  tabs,
  found,
  children,
}: {
  tabs: ReactNode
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
    <>
      <div className="cal-toolbar">
        <h1>Agenda</h1>
        {tabs}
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
      </div>
      <section className="panel cal-list">
        <div hidden={!!words}>{children}</div>
        {words && found(words)}
      </section>
    </>
  )
}
