import { useDeferredValue, useState, type ReactNode } from 'react'
import { useNewAddress } from '../../hooks/useNewAddress'
import { Icon } from '../Design'

/**
 * The top of the agenda, with a place to search beside the names of the pages, which
 * it takes the place of while it is in use, and the list. That only steps aside for
 * what is found, so it is there again at once.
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
  const [isOpen, setIsOpen] = useState(false)
  // Looking a page up can take a phone longer than typing a letter.
  const typed = query.trim()
  const lately = useDeferredValue(typed)
  const words = typed && lately
  const close = () => {
    setQuery('')
    setIsOpen(false)
  }
  // A day that is asked for is in the list, not in what was found.
  useNewAddress(close)
  return (
    <>
      <div className="cal-toolbar">
        <h1>Agenda</h1>
        {!isOpen && tabs}
        <label className="cal-search">
          <Icon name="search" size={18} />
          <input
            type="search"
            enterKeyHint="search"
            aria-label="Search plans"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setIsOpen(true)}
            onBlur={() => setIsOpen(!!typed)}
            onKeyDown={(e) => {
              // What was found is there already. This puts the keyboard away.
              if (e.key === 'Enter' || e.key === 'Escape')
                e.currentTarget.blur()
              if (e.key === 'Escape') close()
            }}
          />
          {isOpen && (
            <button className="text-action" onClick={close}>
              Close
            </button>
          )}
        </label>
      </div>
      <section className="panel cal-list">
        <div hidden={!!words}>{children}</div>
        {words && found(words)}
      </section>
    </>
  )
}
