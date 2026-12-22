import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useSpace } from '../lib/space'
import { haptic } from '../lib/haptics'
import { addDays, formatLongDate, parseYmd } from '../lib/date'
import { mondayOf } from '../lib/calendarGrid'
import { collectOccurrencesInRange } from '../lib/calendarOccurrences'
import type { CalendarEvent, ShoppingItem } from '../types'
import { animateBooks } from '../lib/bookAnimation'
import { books, lookOf, type BookId } from '../lib/notebooks'
import {
  dressLibrary,
  prepareLibrary,
  readyLibrary,
  type ShelfSpots,
} from '../scene/library'
import { Icon } from './Design'
import { FullscreenShortcut } from './FullscreenShortcut'
import './Bookshelf.css'

type Section = BookId
export type Screen = Exclude<Section, 'settings'>
type Contents = { events?: CalendarEvent[]; items?: ShoppingItem[] }

function folio(date: Date) {
  const thursday = addDays(mondayOf(date), 3)
  thursday.setHours(12, 0, 0, 0)
  const first = new Date(thursday.getFullYear(), 0, 1, 12)
  return (
    'Week ' + (1 + Math.floor(Math.round((+thursday - +first) / 86400000) / 7))
  )
}

const adds: Partial<Record<Section, string>> = {
  calendar: 'Add event',
  shopping: 'Add item',
  personal: 'Add goal',
}

/** Uses the page's own way of adding, or asks what to add if it has none. */
function addHere(ask: () => void) {
  const here = document.querySelector<HTMLElement>('main [data-add-here]')
  if (!here) return ask()
  if (here instanceof HTMLInputElement) {
    // Focus first: phones only open the keyboard during the tap itself.
    here.focus({ preventScroll: true })
    here.scrollIntoView({ block: 'center' })
  } else here.click()
}

function useCovers() {
  const { prefs, me, partners } = useSpace()
  return lookOf(prefs, me, partners)
}

function Index({
  events = [],
  items = [],
  back,
  choose,
}: Contents & { back: () => void; choose: (url: string) => void }) {
  const { entries, prefs } = useSpace()
  const { covers } = useCovers()
  const [query, setQuery] = useState('')
  const today = new Date()
  const q = query.toLocaleLowerCase().trim()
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
            url: books[1].url + '&date=' + prefs.markedDay,
          },
        ]
      : []),
    ...entries.map((entry) => ({
      heading: !entry.due_at
        ? 'Note'
        : entry.done
          ? 'Completed reminder'
          : 'Reminder',
      title: entry.body,
      url: books[3].url + '&entry=' + encodeURIComponent(entry.id),
    })),
    ...items.map((item) => ({
      heading: item.purchased ? 'Bought' : 'Shopping',
      title: item.name,
      url: books[2].url + '&item=' + encodeURIComponent(item.id),
    })),
    ...collectOccurrencesInRange(events, today, addDays(today, 90)).map(
      ({ event, date, ymd }) => ({
        heading: formatLongDate(date),
        title: event.title,
        url: books[1].url + '&date=' + ymd + '&view=Day',
      }),
    ),
  ].filter((x) => (x.title + ' ' + x.heading).toLocaleLowerCase().includes(q))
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

export function AppHeader({
  screen,
  onAdd,
  date = new Date(),
  events,
  items,
}: Contents & { screen: Section; onAdd?: () => void; date?: Date }) {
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
  const [lifted, setLifted] = useState(-1)
  const [open, setOpen] = useState(false)
  const hold = useRef<number | undefined>(undefined)
  const dragging = useRef(false)
  const marked = prefs.markedDay
  useEffect(() => () => clearTimeout(hold.current), [])
  useEffect(() => {
    document.title = name + ' · OG Life'
  }, [name])
  function reset() {
    setOpen(false)
    setLifted(-1)
    setBrowsing(false)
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
  function close() {
    const dialog = shelf.current
    if (!dialog || dialog.inert) return
    if (!animateBooks()) {
      dismiss()
      return
    }
    dialog.inert = true
    scene.current?.leave()
    const fade = dialog.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 260,
      fill: 'forwards',
      easing: 'ease-in',
    })
    fade.onfinish = () => {
      dialog.inert = false
      dismiss()
      fade.cancel()
    }
  }
  function dismiss() {
    shelf.current?.close()
    reset()
  }
  function reveal() {
    shelf.current?.showModal()
    setOpen(true)
    haptic()
  }
  function choose(url: string) {
    const destination = books.findIndex(
      (book) => url === book.url || url.startsWith(book.url + '&'),
    )
    if (!browsing && spots && books[destination] !== current)
      readyLibrary()?.pick()
    // The keyed header keeps the dialog in place until the destination
    // commits. Closing it before navigate() exposes a frame of the old page.
    if (books[destination] === current) close()
    haptic()
    navigate(url)
  }
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragging.current = false
    hold.current = window.setTimeout(() => {
      dragging.current = true
      reveal()
    }, 240)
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
    if (dragging.current && shelf.current?.open) {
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
              aria-current={book.id === screen ? 'page' : undefined}
            >
              {covers[i].name}
            </Link>
          ))}
        </nav>
        {screen === 'home' || screen === 'calendar' || screen === 'personal' ? (
          <span className="folio">{folio(date)}</span>
        ) : (
          <span className="page-label">{name}</span>
        )}
        <FullscreenShortcut />
        {onAdd && (
          <button className="header-add" aria-haspopup="dialog" onClick={onAdd}>
            <Icon name="plus" size={18} />
            <span>Add</span>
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
        onPointerMove={(e) => {
          if (dragging.current && shelf.current?.open && e.buttons)
            setLifted(target(e))
        }}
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
      <Link
        className="corner corner-home"
        to={screen === 'home' ? '/app/settings' : '/app'}
      >
        <Icon name={screen === 'home' ? 'sliders' : 'home'} />
        <span>{covers[screen === 'home' ? 5 : 0].name}</span>
      </Link>
      {onAdd && (
        <button
          className="corner corner-add"
          aria-haspopup={
            screen === 'shopping' || screen === 'personal'
              ? undefined
              : 'dialog'
          }
          onClick={() => addHere(onAdd)}
        >
          <Icon name="plus" />
          <span>{adds[screen] ?? 'Add'}</span>
        </button>
      )}
      <dialog
        className="bookshelf"
        data-still={(open && !animateBooks()) || undefined}
        aria-label="Bookshelf"
        ref={shelf}
        onClose={reset}
        onCancel={(e) => {
          e.preventDefault()
          close()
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
                            choose(book.url + '&date=' + marked + '&view=Day')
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
              onClick={close}
            >
              {notch(covers[lifted]?.name ?? name, 'Close')}
            </button>
            {browsing && (
              <Index
                items={items}
                events={events}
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

// Keep the camera and the binding mounted when the route changes. A turn is
// purely visual: navigation and data loading never wait on an animation.
export function BookStage({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation()
  const section =
    pathname === '/app/settings'
      ? 'settings'
      : new URLSearchParams(search).get('screen')
  const index = Math.max(
    0,
    books.findIndex((book) => book.id === section),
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
    let stop: (() => void) | undefined
    function finish() {
      stop?.()
      root!.classList.remove('opening-book')
      root!.removeEventListener('pointerdown', finish, true)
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
    root.addEventListener('pointerdown', finish, true)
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
