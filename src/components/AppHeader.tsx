import { useEffect, type Ref } from 'react'
import { Link } from 'react-router-dom'
import { indexOf } from '../lib/addresses'
import { weekNumber } from '../lib/calendarGrid'
import { tabs, type VolumeId } from '../lib/notebooks'
import { ignoreSecondTap, type Tap } from '../lib/onePress'
import { useSpace } from '../lib/space'
import { Icon } from './Design'
import { FullscreenShortcut } from './FullscreenShortcut'
import { NotesLabel } from './notes/NotesLabel'
import { useFeet } from './notes/useFeet'
import { Bookshelf, type ShelfHandle } from './shelf/Bookshelf'
import type { ShelfContents } from './ShelfIndex'
import { useCovers } from './useCovers'
import './Bookshelf.css'

type Section = VolumeId

const adds: Partial<Record<Section, string>> = {
  shopping: 'Add item',
  goals: 'Add goal',
}
/** Their pages are written on, so adding needs no slip of paper. */
const written: Section[] = ['shopping', 'goals', 'notes']
/** These say which week it is, and the others what they are. */
const undated: Section[] = ['shopping', 'settings', 'album']

/** Uses the page's own way of adding, or asks what to add if it has none. */
function addHere(tap: Tap, ask: () => void) {
  const here = document.querySelector<HTMLElement>('main [data-add-here]')
  if (!here) return ask()
  if (here instanceof HTMLInputElement) {
    // Focus first: phones only open the keyboard during the tap itself.
    here.focus({ preventScroll: true })
    here.scrollIntoView({ block: 'center' })
  } else {
    // What it opens comes to stand under the finger.
    ignoreSecondTap(tap)
    here.click()
  }
}

/** What is around the page of every book: its head, the corners at its foot, and between
 * those the tab of the bookshelf. */
export function AppHeader({
  ref,
  screen,
  onAdd,
  date = new Date(),
  savedNote,
  ...contents
}: ShelfContents & {
  ref?: Ref<ShelfHandle>
  screen: Section
  onAdd?: () => void
  date?: Date
  /** The page of Notes that was written on since it was opened. */
  savedNote?: string
}) {
  const { prefs } = useSpace()
  const { covers } = useCovers()
  const { name } = covers[indexOf(screen)]
  useEffect(() => {
    document.title = name + ' · OG Life'
  }, [name])
  const feet = useFeet()
  const inNotes = screen === 'notes'
  return (
    <>
      <div className="page-stock" aria-hidden="true" />
      <header className="running-head">
        <Link to="/app" aria-label="OG Life overview">
          {prefs.title.trim() || 'OG Life'}
        </Link>
        <nav className="book-tabs" aria-label="Books">
          {tabs.map((book) => (
            <Link
              key={book.id}
              to={book.url}
              // Picked while it is open, a book starts again, as from the shelf.
              replace={false}
              aria-current={book.id === screen ? 'page' : undefined}
            >
              {covers[indexOf(book.id)].name}
            </Link>
          ))}
        </nav>
        {inNotes ? (
          <NotesLabel name={name} saved={savedNote} />
        ) : undated.includes(screen) ? (
          <span className="page-label">{name}</span>
        ) : (
          <span className="folio">{'Week ' + weekNumber(date)}</span>
        )}
        <FullscreenShortcut />
        {onAdd && (
          <button
            className="header-add"
            aria-haspopup={inNotes ? undefined : 'dialog'}
            onClick={(e) => (inNotes ? addHere(e, onAdd) : onAdd())}
          >
            <Icon name="plus" size={18} />
            <span>{inNotes ? feet.add : 'Add'}</span>
          </button>
        )}
      </header>
      <Bookshelf ref={ref} screen={screen} {...contents}>
        {/* On a phone the two corners never move: out on the left, add on the
            right. Wider screens have the links and Add at the top. */}
        {inNotes && feet.toContents ? (
          <button
            className="corner corner-home"
            onClick={(e) => {
              ignoreSecondTap(e)
              feet.toContents!()
            }}
          >
            <Icon name="prev" />
            <span>Contents</span>
          </button>
        ) : (
          <Link
            className="corner corner-home"
            to={screen === 'home' ? '/app/settings' : '/app'}
          >
            <Icon name={screen === 'home' ? 'sliders' : 'home'} />
            <span>
              {covers[indexOf(screen === 'home' ? 'settings' : 'home')].name}
            </span>
          </Link>
        )}
        {onAdd && (
          <button
            className="corner corner-add"
            aria-haspopup={written.includes(screen) ? undefined : 'dialog'}
            onClick={(e) => addHere(e, onAdd)}
          >
            <Icon name="plus" />
            <span>{inNotes ? feet.add : (adds[screen] ?? 'Add')}</span>
          </button>
        )}
      </Bookshelf>
    </>
  )
}
