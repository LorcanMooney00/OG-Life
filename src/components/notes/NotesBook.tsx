import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigationType } from 'react-router-dom'
import { useNewAddress } from '../../hooks/useNewAddress'
import { openKeyboard } from '../../lib/keyboard'
import { lastWritten } from '../../lib/notes/contents'
import { linesOf } from '../../lib/notes/lines'
import { nameOf } from '../../lib/notes/names'
import { useNotes } from '../../lib/notes/useNotes'
import { useSpace } from '../../lib/space'
import { TurningPage } from '../TurningPage'
import { Contents } from './Contents'
import { fetchWriting, forgetUndo } from './editor/fetchWriting'
import type { LinesHandle } from './editor/Lines'
import { fallAway } from './fallAway'
import { NotePage } from './NotePage'
import { NotesWaiting } from './NotesWaiting'
import { TornPages } from './TornPages'
import { useCarryOn } from './useCarryOn'
import type { Kept } from './useKeptPlace'
import { useOpenBook } from './useOpenBook'
import { usePlace } from './usePlace'
import { useTabKey } from './useTabKey'

type Props = {
  /** The pages could not be read, and this device has none of them. */
  failed: boolean
  /** The page that has been written on since it was opened, or none. */
  onSaved: (id?: string) => void
  offerPutBack: (name: string, putBack: () => void) => void
  /** Opens the index of all books, with these words already in it. */
  lookEverywhere: (words: string) => void
}

/**
 * Notes: the contents, and a page for each note. On a phone a page lies over the
 * contents, and on a wide screen the book is open with both beside each other.
 */
export function NotesBook({
  failed,
  onSaved,
  offerPutBack,
  lookEverywhere,
}: Props) {
  const { ready, notes, torn, book } = useNotes()
  const { me } = useSpace()
  const place = usePlace()
  const isOpenBook = useOpenBook()
  const pages = useRef<HTMLDivElement>(null)
  const lines = useRef<LinesHandle>(null)
  const kept = useRef<Kept>(null)
  const [visit, setVisit] = useState(0)
  const [find, setFind] = useState<string | null>(null)
  /** The page that is open, or was last. */
  const [open, setOpen] = useState<string>()

  // What it takes to write is there before a page is opened, and what can be undone
  // on them is kept until the book is closed.
  useEffect(() => {
    void fetchWriting()
    return forgetUndo
  }, [])

  // Picked from the shelf or found in its index, the book starts over.
  const how = useNavigationType()
  useNewAddress(() => {
    const isFromOutside = how === 'PUSH' && !place.inside
    if (how === 'POP' || !(isFromOutside || place.startsOver)) return
    setVisit(visit + 1)
    setFind(null)
    setOpen(undefined)
  })

  const isIn = (pages: { id: string }[]) => pages.some(({ id }) => id === open)
  // One that someone else tears out stays open, as the pen may be on it.
  const others = torn.filter(({ tornBy }) => tornBy !== me.id)
  const besideContents = isIn([...notes, ...others]) ? open : lastWritten(notes)
  const last = place.at === 'contents' ? open : undefined
  const now = place.id ?? (isOpenBook ? besideContents : last)
  if (now !== open) setOpen(now)
  useCarryOn(pages, place, open)
  useTabKey(pages)

  if (place.id === 'new') return <Navigate {...place.toNewPage()} />

  function write() {
    openKeyboard()
    setFind(null)
    place.takePage()
  }
  const offer = (id: string, name: string) =>
    offerPutBack(name, () => {
      book.putBack(id)
      setOpen(id)
    })
  function tearOut(id: string, page: HTMLElement) {
    const { body } = notes.find((note) => note.id === id)!
    fallAway(page)
    book.tearOut(id)
    offer(id, nameOf(linesOf(body)))
    if (place.id) place.leave()
  }

  const contents =
    place.at === 'torn' ? (
      <TornPages
        failed={failed}
        onContents={isOpenBook ? place.leave : undefined}
      />
    ) : (
      <Contents
        failed={failed}
        key={visit}
        visit={visit}
        kept={kept}
        find={find}
        onFind={setFind}
        onWrite={write}
        lookEverywhere={lookEverywhere}
        read={open}
        isBeside={isOpenBook}
      />
    )
  const id = isOpenBook ? open : place.id
  const isKnown = place.fresh || isIn(notes) || isIn(torn)
  // A new page needs none of the others, so it doesn't wait for them.
  const page = id && isKnown && (
    <NotePage
      key={id}
      id={id}
      fresh={place.fresh}
      openAt={place.openAt}
      lines={lines}
      onSaved={onSaved}
      onContents={isOpenBook ? undefined : place.leave}
      onTorn={offer}
      tearOut={(sheet) => tearOut(id, sheet)}
    />
  )
  const missing = id && !isKnown && (
    <section className="notes-sheet" tabIndex={-1}>
      {ready ? (
        <p className="notes-quiet notes-gone" role="status">
          That page isn’t in the book any more.
        </p>
      ) : (
        <NotesWaiting failed={failed} />
      )}
    </section>
  )
  return (
    <div ref={pages} className="notes-book" data-open={isOpenBook || undefined}>
      {isOpenBook ? (
        <>
          <div data-scrolls="">{contents}</div>
          <div data-scrolls="">{page || missing}</div>
        </>
      ) : (
        <TurningPage
          page={place.at === 'contents' ? 0 : 1}
          // A new page is there at once, and one that was torn out has fallen.
          still={place.fresh || (place.at === 'contents' && isIn(torn))}
        >
          {page || missing || contents}
        </TurningPage>
      )}
      {/* What adds here, for the corner at the foot. See addHere in AppHeader. */}
      <button
        hidden
        data-add-here=""
        onClick={page ? () => lines.current?.addLine() : write}
      />
    </div>
  )
}
