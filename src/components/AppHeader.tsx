import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useSpace } from '../lib/space'
import { haptic } from '../lib/haptics'
import { addDays, formatLongDate, parseYmd } from '../lib/date'
import { mondayOf, weekNumber } from '../lib/calendarGrid'
import { collectOccurrencesInRange } from '../lib/calendarOccurrences'
import { WEEKS_KEPT, weekLabel, weekPlans, whichWeek } from '../lib/weekPlans'
import type { CalendarEvent, ShoppingItem } from '../types'
import { addressOf, bookAt, indexOf, todosIn, todosOn } from '../lib/addresses'
import { animateBooks } from '../lib/bookAnimation'
import { goalIndex } from '../lib/goalIndex'
import type { Goal } from '../lib/goals'
import { books, lookOf, type BookId } from '../lib/notebooks'
import { linesOf, wordsIn } from '../lib/notes/lines'
import { nameOf } from '../lib/notes/names'
import { asked } from '../lib/notes/search'
import { useNotes } from '../lib/notes/useNotes'
import { ignoreSecondTap, ONE_PRESS, type Tap } from '../lib/onePress'
import { plain } from '../lib/plain'
import { reminderIndex } from '../lib/reminderIndex'
import type { Reminder } from '../lib/reminders'
import {
  dressLibrary,
  prepareLibrary,
  readyLibrary,
  type ShelfSpots,
} from '../scene/library'
import { Icon } from './Design'
import { FullscreenShortcut } from './FullscreenShortcut'
import { NotesLabel } from './notes/NotesLabel'
import { useFeet } from './notes/useFeet'
import { usePlace } from './notes/usePlace'
import './Bookshelf.css'

/** Nobody can aim at a book before they have seen the shelf. */
const SEEN = 200

type Section = BookId
type Contents = {
  events?: CalendarEvent[]
  items?: ShoppingItem[]
  goals?: Goal[]
  reminders?: Reminder[]
}

const adds: Partial<Record<Section, string>> = {
  shopping: 'Add item',
  goals: 'Add goal',
}
/** Their pages are written on, so adding needs no slip of paper. */
const written: Section[] = ['shopping', 'goals', 'notes']
/** These say which week it is, and the others what they are. */
const undated: Section[] = ['shopping', 'settings']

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

function useCovers() {
  const { prefs, me, partners } = useSpace()
  return lookOf(prefs, me, partners)
}

function Index({
  events = [],
  items = [],
  goals = [],
  reminders = [],
  find,
  back,
  choose,
}: Contents & {
  /** What was looked for in a book, and is not in there. */
  find: string
  back: () => void
  choose: (url: string) => void
}) {
  const { prefs } = useSpace()
  const { notes } = useNotes()
  const { covers } = useCovers()
  const [query, setQuery] = useState(find)
  const today = new Date()
  const words = asked(query)
  const matches = [
    ...books.map((b, i) => ({
      // A renamed book can still be found by what it is.
      heading: covers[i].name === b.label ? 'Book' : 'Book · ' + b.label,
      title: covers[i].name,
      url: b.url,
    })),
    ...(prefs.markedDay
      ? [
          {
            heading: 'Bookmark',
            title: formatLongDate(parseYmd(prefs.markedDay)),
            url: addressOf('calendar', { date: prefs.markedDay }),
          },
        ]
      : []),
    ...notes.map(({ id, body }) => ({
      heading: 'Note',
      title: nameOf(linesOf(body)),
      url: addressOf('notes', { entry: id }),
      all: wordsIn(body),
    })),
    ...reminderIndex(reminders, today),
    ...items.map((item) => ({
      heading: item.purchased ? 'Buy again' : 'Shopping',
      title: item.name,
      url: addressOf('shopping', { item: item.id }),
    })),
    ...goalIndex(goals, today),
    ...collectOccurrencesInRange(events, today, addDays(today, 90)).map(
      ({ event, date, ymd }) => ({
        heading: formatLongDate(date),
        title: event.title,
        url: addressOf('calendar', { date: ymd }),
      }),
    ),
    // Three months of weeks, then the last few, most recent first.
    ...Array.from({ length: 13 + WEEKS_KEPT }, (_, i) =>
      addDays(mondayOf(today), 7 * (i < 13 ? i : 12 - i)),
    ).flatMap((monday) => {
      const week = whichWeek(monday, today)
      return weekPlans(events, monday).map(({ event }) => ({
        heading:
          week === 'that week' ? 'In ' + weekLabel(monday) : 'Any day ' + week,
        title: event.title,
        url: addressOf(todosIn(monday, today), todosOn(monday)),
      }))
    }),
  ].filter((x) => {
    const text = plain(('all' in x ? x.all : x.title) + ' ' + x.heading)
    return words.every((word) => text.includes(word))
  })
  return (
    <section className="shelf-index">
      <div>
        <h2>Shelf index</h2>
        <button onClick={back}>Back to shelf</button>
      </div>
      <input
        type="search"
        autoFocus
        aria-label="Search the shelf"
        placeholder="Find a page…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {!matches.length && <p>No matching pages</p>}
      {matches.slice(0, 100).map(({ title, heading, url }, i) => (
        <button key={url + i} onClick={() => choose(url)}>
          <small>{heading}</small>
          <span>{title}</span>
        </button>
      ))}
    </section>
  )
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
}: Contents & {
  ref?: Ref<HeaderHandle>
  screen: Section
  onAdd?: () => void
  date?: Date
  /** The page of Notes that was written on since it was opened. */
  savedNote?: string
}) {
  const { prefs, invites } = useSpace()
  const { covers } = useCovers()
  const current = books.find((book) => book.id === screen)!
  const { name, cloth } = covers[books.indexOf(current)]
  const navigate = useNavigate()
  const shelf = useRef<HTMLDialogElement>(null)
  const scene = useRef<{ leave: () => void; stop: () => void } | null>(null)
  const [spots, setSpots] = useState<ShelfSpots | null>(null)
  const row = useRef<HTMLDivElement>(null)
  const [browsing, setBrowsing] = useState(false)
  const [find, setFind] = useState('')
  const [lifted, setLifted] = useState(-1)
  const [open, setOpen] = useState(false)
  const hold = useRef<number | undefined>(undefined)
  const pressedAt = useRef(0)
  const dragging = useRef(false)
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
  const inNotes = screen === 'notes'
  function reset() {
    setOpen(false)
    setLifted(-1)
    setBrowsing(false)
    setFind('')
    setSpots(null)
  }
  useLayoutEffect(() => {
    const host = shelf.current
    if (!open || !host) return
    let gone = false
    function show() {
      const library = readyLibrary()
      if (!gone && host && library)
        scene.current = library.showShelf(host, animateBooks(), setSpots)
    }
    if (readyLibrary()) show()
    else void prepareLibrary().then(show)
    return () => {
      gone = true
      scene.current?.stop()
      scene.current = null
    }
  }, [open])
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
    if (!animateBooks()) {
      dismiss()
      return
    }
    dialog.inert = true
    scene.current?.leave()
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
    if (animateBooks()) {
      fade.current = dialog.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 260,
        fill: 'both',
        easing: 'ease-out',
      })
    }
    setOpen(true)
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
    const destination = books.findIndex(
      (book) => url === book.url || url.startsWith(book.url + '&'),
    )
    haptic()
    // The keyed header keeps the dialog in place until the destination
    // commits. Closing it before navigate() exposes a frame of the old page.
    if (books[destination] === current) {
      close()
      if (inNotes) pick(url)
      else navigate(url)
      return
    }
    const leave = () => {
      if (!browsing && spots) readyLibrary()?.pick(destination)
      navigate(url)
    }
    // Chosen while the shelf is still appearing: let it finish, but quickly.
    if (fade.current?.playState === 'running') fadeTo(1, 110, leave)
    else leave()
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
  // The spines are unequal widths. Hit-test their live horizontal positions
  // so a finger can stay below the titles while dragging across the shelf.
  function target(e: PointerEvent<HTMLButtonElement>) {
    if (
      !row.current ||
      e.clientY > e.currentTarget.getBoundingClientRect().top - 16
    )
      return -1
    return Array.from(row.current.children).findIndex((child) => {
      const rect = child.getBoundingClientRect()
      return e.clientX >= rect.left && e.clientX < rect.right
    })
  }
  function finish(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary) return
    clearTimeout(hold.current)
    if (dragging.current && shelf.current?.open && since(openedAt) > SEEN) {
      const index = target(e)
      if (index >= 0) choose(books[index].url)
    }
  }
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
          {books.map((book, i) => (
            <Link
              key={book.id}
              to={book.url}
              // Picked while it is open, a book starts again, as from the shelf.
              replace={false}
              aria-current={book.id === screen ? 'page' : undefined}
            >
              {covers[i].name}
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
          if (e.detail && !pressedHere.current) e.stopPropagation()
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close()
        }}
      >
        {open && (
          <>
            <div
              className="shelf-stage"
              data-drawn={spots !== null || undefined}
              inert={browsing}
            >
              <div className="book-row" ref={row}>
                {books.map((book, i) => {
                  return (
                    <div
                      key={book.id}
                      className="book-slot"
                      style={spots?.books[i] ?? { background: covers[i].cloth }}
                    >
                      <button
                        aria-current={book.id === screen ? 'page' : undefined}
                        aria-label={covers[i].name}
                        data-lifted={i === lifted || undefined}
                        onPointerEnter={() => setLifted(i)}
                        onPointerLeave={() => setLifted(-1)}
                        onFocus={(e) => {
                          if (e.currentTarget.matches(':focus-visible'))
                            setLifted(i)
                        }}
                        onBlur={() => setLifted(-1)}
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
            </div>
            <button
              className="hold-notch"
              style={
                {
                  '--binding': covers[lifted]?.cloth ?? cloth,
                } as CSSProperties
              }
              hidden={browsing}
              aria-label="Close bookshelf"
              onClick={() => {
                closedAt.current = performance.now()
                close()
              }}
            >
              {notch(covers[lifted]?.name ?? name, 'Close')}
            </button>
            {browsing && (
              <Index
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

/** Ignores the click that belongs to the press happening now, and no other. */
function dropClick(root: HTMLElement) {
  function drop(e: MouseEvent) {
    if (!e.detail) return
    e.preventDefault()
    e.stopPropagation()
  }
  root.addEventListener('click', drop, true)
  window.addEventListener(
    'pointerdown',
    () => root.removeEventListener('click', drop, true),
    { capture: true, once: true },
  )
}

// Keep the camera and the binding mounted when the route changes. A turn is
// purely visual: navigation and data loading never wait on an animation.
export function BookStage({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation()
  const index = indexOf(
    pathname === '/app/settings' ? 'settings' : bookAt(search),
  )
  const look = useCovers()
  const cover = look.covers[index]
  const dressed = JSON.stringify(look)
  // Before the opening below, so the book that opens is the one they made.
  useLayoutEffect(() => dressLibrary(JSON.parse(dressed)), [dressed])
  const previous = useRef(index)
  const stage = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = stage.current
    const from = previous.current
    previous.current = index
    if (!root) return
    if (!animateBooks()) {
      // The shelf still needs its artwork, but nothing has to wait for it.
      const later = window.setTimeout(() => void prepareLibrary(), 600)
      return () => clearTimeout(later)
    }
    let stop: ((gently?: boolean) => void) | undefined
    let began = -Infinity
    function skip(e: Event) {
      // The second tap on a chosen book is not a wish to skip it.
      const echo = performance.now() - began < ONE_PRESS
      // The links between books are always in the same place. Nobody means to
      // press anything else on a page they cannot see yet.
      const known = (e.target as Element).closest('.running-head, .hold-notch')
      if (echo || (readyLibrary()?.covering && !known)) dropClick(root!)
      if (echo) return
      stop?.(true)
      finish()
    }
    function finish() {
      stop?.()
      root!.classList.remove('opening-book')
      root!.removeEventListener('pointerdown', skip, true)
      window.removeEventListener('keydown', finish)
      document.removeEventListener('visibilitychange', finish)
      clearTimeout(waiting)
      cancelled = true
    }
    let cancelled = false
    function play() {
      const library = readyLibrary()
      if (cancelled) return
      if (!library) return finish()
      clearTimeout(waiting)
      root!.toggleAttribute('data-picked', library.picked)
      if (library.picked) began = performance.now()
      const style = getComputedStyle(root!)
      const colour = (name: string) => style.getPropertyValue(name).trim()
      stop = library.openBook(
        root!,
        root!.querySelector('.bound-volume')!.getBoundingClientRect(),
        index,
        {
          launch: from === index,
          side: Math.sign(index - from),
          stock: {
            leaf: colour('--leaf'),
            ink: colour('--ink'),
            rule: colour('--track'),
            margin: colour('--warm'),
          },
        },
        finish,
      )
    }
    root.classList.add('opening-book')
    root.addEventListener('pointerdown', skip, true)
    window.addEventListener('keydown', finish)
    document.addEventListener('visibilitychange', finish)
    // Show the page rather than wait for artwork on a slow connection.
    const waiting = window.setTimeout(finish, 1500)
    if (readyLibrary()) play()
    else void prepareLibrary().then(play)
    return finish
  }, [index])
  return (
    <div
      ref={stage}
      className="book-stage desk"
      style={{ '--binding': cover.cloth } as CSSProperties}
    >
      <div className="bound-volume">{children}</div>
      <div className="hold-notch leaving-notch" aria-hidden="true">
        <i />
        <span>{cover.name}</span>
        <small>Close</small>
      </div>
    </div>
  )
}
