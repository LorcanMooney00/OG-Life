import { useRef } from 'react'
import { useNow } from '../../hooks/useNow'
import { tornBy } from '../../lib/notes/contents'
import { linesOf } from '../../lib/notes/lines'
import { nameOf } from '../../lib/notes/names'
import { useNotes } from '../../lib/notes/useNotes'
import { useSpace } from '../../lib/space'
import { Icon } from '../Design'
import { NotesWaiting } from './NotesWaiting'
import { useLeaving } from './useLeaving'
import { usePutAway } from './usePutAway'
import { useStillRows } from './useStillRows'
import { useWho } from './useWho'

/** What was torn out, to put back for as long as it is kept. */
export function TornPages({
  failed,
  onContents,
}: {
  failed: boolean
  /** Out to the contents, where no corner at the foot leads there. */
  onContents?: () => void
}) {
  const { ready, torn, book } = useNotes()
  const { partners } = useSpace()
  const who = useWho()
  const now = useNow()
  const sheet = useRef<HTMLElement>(null)
  const keepStill = useStillRows(sheet)
  function endNews() {
    const { torn, news } = book.snapshot()
    book.read(torn.map(({ id }) => id).filter((id) => news[id]))
  }
  useLeaving(endNews)
  usePutAway(endNews)
  return (
    <section
      ref={sheet}
      className="torn-pages notes-sheet"
      tabIndex={-1}
      onClickCapture={keepStill}
    >
      <div className="contents-head">
        <h1>Torn-out pages</h1>
        {onContents && (
          <button onClick={onContents}>
            <Icon name="prev" size={18} />
            Contents
          </button>
        )}
      </div>
      <div className="contents-list">
        {ready || torn.length ? (
          <p className="notes-quiet">
            {torn.length
              ? 'Kept here for 30 days' +
                (partners.length ? ', for both of you.' : '.')
              : 'Nothing torn out.'}
          </p>
        ) : (
          <NotesWaiting failed={failed} />
        )}
        {torn.map((page) => {
          const name = nameOf(linesOf(page.body))
          return (
            <div key={page.id} className="torn-page">
              <div className="contents-words">
                <span className="contents-name">{name}</span>
                <span className="contents-under">{tornBy(page, who, now)}</span>
              </div>
              <button
                className="notes-link"
                aria-label={'Put back ' + name}
                onClick={() => book.putBack(page.id)}
              >
                Put back
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
