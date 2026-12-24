import { useRef, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { useNow } from '../../hooks/useNow'
import { contentsPage, isAllTold } from '../../lib/notes/contents'
import { linesOf } from '../../lib/notes/lines'
import { nameOf } from '../../lib/notes/names'
import { useNotes } from '../../lib/notes/useNotes'
import { asked } from '../../lib/notes/search'
import { ignoreSecondTap } from '../../lib/onePress'
import { Icon } from '../Design'
import { ContentsRow } from './ContentsRow'
import { NotesWaiting } from './NotesWaiting'
import { SearchLine } from './SearchLine'
import { useKeptPlace, type Kept } from './useKeptPlace'
import { useLeaving } from './useLeaving'
import { usePlace } from './usePlace'
import { usePutAway } from './usePutAway'
import { useStillRows } from './useStillRows'
import { useWho } from './useWho'

type Props = {
  /** The pages could not be read. */
  failed: boolean
  /** What is looked for, or null when nothing is. */
  find: string | null
  onFind: (find: string | null) => void
  onWrite: () => void
  /** Opens the index of all books, with these words already in it. */
  lookEverywhere: (words: string) => void
  /** The page that was read last, and whether it is open beside the contents. */
  read?: string
  isBeside: boolean
  kept: RefObject<Kept | null>
  visit: number
}

/** The page that the book opens on. It writes itself. */
export function Contents({
  failed,
  find,
  onFind,
  onWrite,
  lookEverywhere,
  read,
  isBeside,
  kept,
  visit,
}: Props) {
  const { ready, notes, torn, news, book } = useNotes()
  const place = usePlace()
  const who = useWho()
  const now = useNow()
  const page = useRef<HTMLElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const search = useRef<HTMLButtonElement>(null)
  useKeptPlace(page, kept, visit, read)
  const keepStill = useStillRows(page, find)
  /** These have been read in full by now, without being opened. */
  function endNews() {
    const { notes, news } = book.snapshot()
    const isRead = notes.filter(
      (note) => news[note.id] && isAllTold(note, news[note.id]),
    )
    book.read(isRead.map(({ id }) => id))
  }
  useLeaving(endNews)
  usePutAway(endNews)

  const open = isBeside ? read : undefined
  const told = Object.fromEntries(
    Object.entries(news).filter(([id]) => id !== open),
  )
  const words = find ?? ''
  const isLooking = asked(words).length > 0
  const groups = contentsPage({ notes, torn, news: told }, who, now, words)
  const newlyTorn = torn.filter(({ id }) => news[id])
  return (
    <section
      ref={page}
      className="contents notes-sheet"
      tabIndex={-1}
      onClickCapture={keepStill}
    >
      {find === null ? (
        <div className="contents-head">
          <h1>Notes</h1>
          <button
            ref={search}
            onClick={() => {
              // Drawn at once, as an iPhone only opens its keyboard during the tap.
              flushSync(() => onFind(''))
              field.current!.focus()
            }}
          >
            <Icon name="search" size={18} />
            Search
          </button>
        </div>
      ) : (
        <SearchLine
          field={field}
          find={find}
          onFind={onFind}
          onClose={() => {
            flushSync(() => onFind(null))
            search.current!.focus()
          }}
        />
      )}
      <div className="contents-list">
        {find === null && (
          <button
            className="contents-write"
            onClick={(e) => {
              ignoreSecondTap(e)
              onWrite()
            }}
          >
            <Icon name="plus" />
            Write a new note
          </button>
        )}
        {groups.map(({ name, atFront, rows }) => (
          <section key={name}>
            <h2>
              {atFront && <i className="notes-ribbon" />}
              {name}
            </h2>
            {rows.map((row) => (
              <ContentsRow
                key={row.id}
                row={row}
                isOpen={row.id === open}
                link={
                  row.torn
                    ? place.toTornPages()
                    : place.toPage(row.id, row.openAt)
                }
              />
            ))}
          </section>
        ))}
        {!ready && <NotesWaiting failed={failed} others={!!groups.length} />}
        {ready && isLooking && !groups.length && (
          <div className="contents-nothing">
            <p role="status">Nothing with “{words.trim()}” in it.</p>
            <button
              className="notes-link"
              onClick={() => lookEverywhere(words)}
            >
              Look in every book
            </button>
          </div>
        )}
        {ready && !isLooking && !groups.length && (
          <p className="notes-quiet">
            Nothing here yet. Good first pages: the Wi-Fi password, what to
            pack, who fixes the boiler.
          </p>
        )}
        {!isLooking && torn.length > 0 && (
          <Link
            {...place.toTornPages()}
            className="contents-torn"
            onClick={ignoreSecondTap}
          >
            <span className="notes-link">
              {torn.length} torn-out {torn.length === 1 ? 'page' : 'pages'}
            </span>
            {newlyTorn.length > 0 && (
              <small>
                {who(news[newlyTorn[0].id].by)} tore out{' '}
                {newlyTorn.map(({ body }) => nameOf(linesOf(body))).join(', ')}
              </small>
            )}
          </Link>
        )}
      </div>
    </section>
  )
}
