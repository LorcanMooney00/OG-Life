import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type Ref,
} from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { addressOf, indexOf } from '../lib/addresses'
import { animateBooks } from '../lib/bookAnimation'
import { weekNumber } from '../lib/calendarGrid'
import { formatLongDate, parseYmd } from '../lib/date'
import { haptic } from '../lib/haptics'
import { row as slots, tabs, volumes, type VolumeId } from '../lib/notebooks'
import { ignoreSecondTap, ONE_PRESS, type Tap } from '../lib/onePress'
import { useSpace } from '../lib/space'
import { readyLibrary } from '../scene/library'
import { Icon } from './Design'
import { FullscreenShortcut } from './FullscreenShortcut'
import { NotesLabel } from './notes/NotesLabel'
import { useFeet } from './notes/useFeet'
import { usePlace } from './notes/usePlace'
import { boardBeside, useTurn } from './shelf/board'
import { leftFor } from './shelf/places'
import { PictureButtons } from './shelf/PictureButtons'
import { useShelf } from './shelf/useShelf'
import { ShelfIndex, type ShelfContents } from './ShelfIndex'
import { useCovers } from './useCovers'
import './Bookshelf.css'

const album = indexOf('album')

/** Nobody can aim at a book before they have seen the shelf. */
const SEEN = 200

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

export type HeaderHandle = {
  /** Opens the index of all books, with these words already in it. */
  lookFor: (words: string) => void
}

export function AppHeader({
  ref,
  screen,
  onAdd,
  date = new Date(),
  events,
  items,
  goals,
  reminders,
  savedNote,
}: ShelfContents & {
  ref?: Ref<HeaderHandle>
  screen: Section
  onAdd?: () => void
  date?: Date
  /** The page of Notes that was written on since it was opened. */
  savedNote?: string
}) {
  const { prefs, invites } = useSpace()
  const { covers } = useCovers()
  const current = volumes.find((volume) => volume.id === screen)!
  const { name, cloth } = covers[volumes.indexOf(current)]
  const navigate = useNavigate()
  const shelf = useRef<HTMLDialogElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const [browsing, setBrowsing] = useState(false)
  const [find, setFind] = useState('')
  const [lifted, setLifted] = useState(-1)
  const [open, setOpen] = useState(false)
  const isBeside = screen === 'home'
  const dragging = useRef(false)
  const around = useShelf(shelf, goals, open, {
    isBeside,
    isPicking: () => dragging.current,
    moved: () => setLifted(-1),
    toBoard: () => choose(addressOf('home')),
  })
  const turnToBoard = useTurn()
  const { spots, pictures, stop } = around
  const hold = useRef<number | undefined>(undefined)
  const pressedAt = useRef(0)
  const fade = useRef<Animation | undefined>(undefined)
  const openedAt = useRef(-Infinity)
  const closedAt = useRef(-Infinity)
  const pressedHere = useRef(false)
  const marked = prefs.markedDay
  useEffect(() => () => clearTimeout(hold.current), [])
  useEffect(() => {
    document.title = name + ' · OG Life'
  }, [name])
  const feet = useFeet()
  const { pick } = usePlace()
  const here = useLocation()
  const inNotes = screen === 'notes'
  function reset() {
    setOpen(false)
    setLifted(-1)
    setBrowsing(false)
    setFind('')
  }
  useEffect(() => {
    readyLibrary()?.lift(lifted)
  }, [lifted])
  const since = (moment: { current: number }) =>
    performance.now() - moment.current
  /** Always sets off from what is on screen, so interrupting it never jumps. */
  function fadeTo(opacity: number, duration: number, done?: () => void) {
    const dialog = shelf.current!
    const from = getComputedStyle(dialog).opacity
    fade.current?.cancel()
    fade.current = dialog.animate([{ opacity: from }, { opacity }], {
      duration,
      fill: 'both',
      easing: 'ease-out',
    })
    fade.current.onfinish = () => done?.()
  }
  function close() {
    const dialog = shelf.current
    if (!dialog?.open || dialog.inert) return
    if (boardBeside(dialog)) {
      // Both at once, so that the shelf stays in sight as it changes hands.
      flushSync(() => {
        dismiss()
        turnToBoard()
      })
      return
    }
    if (!animateBooks()) {
      dismiss()
      return
    }
    dialog.inert = true
    around.leave()
    fadeTo(0, 280, dismiss)
  }
  function dismiss() {
    const dialog = shelf.current
    if (dialog) {
      dialog.inert = false
      dialog.close()
    }
    fade.current?.cancel()
    reset()
  }
  function reveal() {
    clearTimeout(hold.current)
    const dialog = shelf.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    openedAt.current = performance.now()
    pressedHere.current = false
    // The board stays in sight while the reader turns from it.
    const board = boardBeside(dialog)
    if (animateBooks() && !board) {
      fade.current = dialog.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 260,
        fill: 'both',
        easing: 'ease-out',
      })
    }
    if (board) flushSync(() => setOpen(true))
    else setOpen(true)
    haptic()
  }
  useImperativeHandle(ref, () => ({
    lookFor(words) {
      setFind(words)
      setBrowsing(true)
      reveal()
    },
  }))
  function choose(url: string) {
    const destination = volumes.findIndex(
      (volume) => url === volume.url || url.startsWith(volume.url + '&'),
    )
    haptic()
    // The keyed header keeps the dialog in place until the destination
    // commits. Closing it before navigate() exposes a frame of the old page.
    if (volumes[destination] === current) {
      close()
      // What was open already is no step to go back over.
      if (url === here.pathname + here.search)
        navigate(url, { replace: true, state: here.state })
      else if (inNotes) pick(url)
      else navigate(url)
      return
    }
    const leave = () => {
      if (!browsing && spots) readyLibrary()?.pick(destination)
      navigate(url)
    }
    // Chosen while the shelf is still appearing: let it finish, but quickly.
    if (fade.current?.playState === 'running') fadeTo(1, 110, leave)
    else around.whenThere(leave)
  }
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return
    clearTimeout(hold.current)
    // The second tap on Close lands here once the shelf has gone.
    dragging.current = since(closedAt) < ONE_PRESS
    if (dragging.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pressedAt.current = e.clientY
    hold.current = window.setTimeout(pullOut, 240)
  }
  function pullOut() {
    dragging.current = true
    reveal()
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || !e.buttons) return
    if (dragging.current) {
      if (shelf.current?.open) setLifted(target(e))
    } else if (pressedAt.current - e.clientY > 12) pullOut()
  }
  // The spines are unequal widths, and a finger can stay below the titles while it goes
  // along the shelf. On the way from the board they only pass under it, so it is on the one
  // that comes to stand there.
  function target(e: PointerEvent<HTMLButtonElement>) {
    // The shelf's own tab, as the one that was pressed goes away with the board.
    const tab = shelf.current?.querySelector(':scope > .hold-notch')
    if (
      !row.current ||
      !tab ||
      e.clientY > tab.getBoundingClientRect().top - 16
    )
      return -1
    const { children, offsetLeft } = row.current
    return Array.from(children).findIndex((slot) => {
      const spot = slot as HTMLElement
      const left = offsetLeft + spot.offsetLeft
      return e.clientX >= left && e.clientX < left + spot.offsetWidth
    })
  }
  function finish(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary) return
    clearTimeout(hold.current)
    if (dragging.current && shelf.current?.open && since(openedAt) > SEEN) {
      const index = target(e)
      if (index >= 0) choose(slots[index].url)
    }
  }
  /** What brings a book out of the row while a finger or a mouse is on it. */
  const lifts = (index: number) => ({
    // Not one that only slides in under a mouse.
    onPointerDown: () => setLifted(index),
    onPointerMove: () => setLifted(index),
    onPointerLeave: () => setLifted(-1),
    onBlur: () => setLifted(-1),
  })
  /** What the tab at the foot of the shelf is about, if it is another book. */
  const held = covers[stop === 'album' ? album : lifted]
  const notch = (label: string, hint: string) => (
    <>
      <i />
      <span>{label}</span>
      <small>{hint}</small>
    </>
  )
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
      <button
        className="hold-notch"
        style={{ '--binding': cloth } as CSSProperties}
        aria-label={name + '. Open bookshelf'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={() => {
          clearTimeout(hold.current)
          dragging.current = false
          // The thumb may still move, with another finger that is on the board.
          pressedAt.current = -Infinity
        }}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (!dragging.current || e.detail === 0) reveal()
          dragging.current = false
        }}
      >
        {notch(name, 'All books')}
      </button>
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
      <dialog
        className="bookshelf"
        aria-label="Bookshelf"
        ref={shelf}
        onClose={reset}
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        // Letting go of the press that opened the shelf, or the second half of
        // a double tap, lands on Close. Only a press that began here counts.
        onPointerDownCapture={(e) => {
          pressedHere.current =
            since(openedAt) > ONE_PRESS ||
            !(e.target as Element).closest('.hold-notch')
        }}
        onClickCapture={(e) => {
          if (!e.detail) return
          const meant = '.book-slot, .shelf-album, .library-card, .hold-notch'
          // What else there is passes by, and nobody means to press that.
          const isInPassing = !(e.target as Element).closest(meant)
          if (!pressedHere.current || (isInPassing && around.hurry()))
            e.stopPropagation()
        }}
        onClick={(e) => {
          if (e.target !== e.currentTarget) return
          if (!around.tapped(e.clientX, e.clientY)) close()
        }}
      >
        {open && (
          <>
            <div
              className="shelf-stage"
              data-drawn={spots !== null || undefined}
              inert={browsing}
              // Whatever a keyboard comes to is in sight, before it says so.
              onFocusCapture={(e) => {
                if (e.target.matches(':focus-visible:not(.shelf-album)'))
                  around.lookAt()
              }}
            >
              <div className="book-row" ref={row}>
                {slots.map((book, i) => {
                  return (
                    <div
                      key={book.id}
                      className="book-slot"
                      data-jar={book.id === 'home' || undefined}
                      style={
                        spots
                          ? (spots.books[i] ?? spots.jar)
                          : { background: covers[i].cloth }
                      }
                    >
                      <button
                        aria-current={book.id === screen ? 'page' : undefined}
                        aria-label={covers[i].name}
                        data-lifted={i === lifted || undefined}
                        {...lifts(i)}
                        onFocus={(e) => {
                          if (e.currentTarget.matches(':focus-visible'))
                            setLifted(i)
                        }}
                        onClick={() => choose(book.url)}
                      >
                        <span>{covers[i].name}</span>
                      </button>
                      {book.id === 'calendar' && marked && (
                        <button
                          className="shelf-ribbon"
                          aria-label={
                            'Open bookmark ' + formatLongDate(parseYmd(marked))
                          }
                          onClick={() =>
                            choose(addressOf('calendar', { date: marked }))
                          }
                        />
                      )}
                      {book.id === 'settings' &&
                        invites.some((i) => i.incoming) && (
                          <span
                            className="invite-dot"
                            aria-label="Pending invitation"
                          />
                        )}
                    </div>
                  )
                })}
              </div>
              <button
                className="library-card"
                style={spots?.card}
                onClick={() => setBrowsing(true)}
              >
                <b>Shelf index</b>
                <span>Find a page</span>
              </button>
              {spots && pictures && (
                <PictureButtons {...around} pictures={pictures} />
              )}
              <button
                className="shelf-album"
                style={spots?.album}
                aria-label={covers[album].name}
                aria-current={screen === 'album' ? 'page' : undefined}
                data-lifted={lifted === album || undefined}
                {...lifts(album)}
                onFocus={(e) => {
                  if (!e.currentTarget.matches(':focus-visible')) return
                  around.lookAt('album')
                  setLifted(album)
                }}
                onClick={() => choose(addressOf('album'))}
              >
                <span>{covers[album].name}</span>
              </button>
            </div>
            <button
              className="hold-notch"
              style={
                {
                  '--binding': held?.cloth ?? cloth,
                } as CSSProperties
              }
              hidden={browsing}
              aria-label="Close bookshelf"
              onClick={() => {
                closedAt.current = performance.now()
                close()
              }}
            >
              {notch(
                stop && stop !== 'album' && pictures
                  ? leftFor(pictures, stop)
                  : (held?.name ?? name),
                'Close',
              )}
            </button>
            {browsing && (
              <ShelfIndex
                items={items}
                events={events}
                goals={goals}
                reminders={reminders}
                find={find}
                back={() => setBrowsing(false)}
                choose={choose}
              />
            )}
          </>
        )}
      </dialog>
    </>
  )
}
