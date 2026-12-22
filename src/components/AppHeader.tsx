import {
  Fragment,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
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
import { bindings } from '../lib/bindings'
import { DeskWood, ShelfFrame, ShelfSpine } from './ShelfArt'
import { BookBinding, Ruling, DeskLamp } from './BookBinding'
import { leaves, openVolume, type PickupPosition } from './bookMotion'
import { FullscreenShortcut } from './FullscreenShortcut'
import './Bookshelf.css'

const books = [
  { id: 'home', label: 'Overview', url: '/app' },
  { id: 'calendar', label: 'Calendar', url: '/app?screen=calendar' },
  { id: 'shopping', label: 'Shopping', url: '/app?screen=shopping' },
  { id: 'notes', label: 'Notes', url: '/app?screen=notes' },
  { id: 'personal', label: 'Personal', url: '/app?screen=personal' },
  { id: 'settings', label: 'Settings', url: '/app/settings' },
] as const
function slotStyle(i: number) {
  const { w, h } = bindings[i]
  return {
    width: ((Math.max(w, 43) * 1.2) / 390) * 100 + '%',
    height: (h / 800) * 100 + '%',
  }
}
type Section = (typeof books)[number]['id']
export type Screen = Exclude<Section, 'settings'>
const Pickup = createContext<(slot: PickupPosition | null) => void>(() => {})
type Contents = { events?: CalendarEvent[]; items?: ShoppingItem[] }

function folio(date: Date) {
  const thursday = addDays(mondayOf(date), 3)
  thursday.setHours(12, 0, 0, 0)
  const first = new Date(thursday.getFullYear(), 0, 1, 12)
  return (
    'Week ' + (1 + Math.floor(Math.round((+thursday - +first) / 86400000) / 7))
  )
}

function Index({
  events = [],
  items = [],
  back,
  choose,
}: Contents & { back: () => void; choose: (url: string) => void }) {
  const { entries, prefs } = useSpace()
  const [query, setQuery] = useState('')
  const today = new Date()
  const q = query.toLocaleLowerCase().trim()
  const matches = [
    ...books.map((b) => ({ heading: 'Book', title: b.label, url: b.url })),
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
  const current = books.find((book) => book.id === screen)!
  const navigate = useNavigate()
  const pickup = useContext(Pickup)
  const shelf = useRef<HTMLDialogElement>(null)
  const pullback = useRef<Animation | null>(null)
  const row = useRef<HTMLDivElement>(null)
  const [browsing, setBrowsing] = useState(false)
  const [lifted, setLifted] = useState(-1)
  const [open, setOpen] = useState(false)
  const hold = useRef<number | undefined>(undefined)
  const dragging = useRef(false)
  const marked = prefs.markedDay
  useEffect(() => () => clearTimeout(hold.current), [])
  useEffect(() => {
    document.title = current.label + ' · OG Life'
  }, [current.label])
  function reset() {
    setOpen(false)
    setLifted(-1)
    setBrowsing(false)
  }
  useLayoutEffect(() => {
    const volume = shelf.current?.closest('.bound-volume')
    if (
      !open ||
      !volume ||
      matchMedia('(pointer: coarse), (max-width: 680px)').matches ||
      !animateBooks()
    )
      return
    const pull = volume.animate(
      [
        {
          transform: 'perspective(1200px) rotateX(0deg) rotateZ(0deg) scale(1)',
        },
        {
          transform:
            'perspective(1200px) rotateX(30deg) rotateZ(-7deg) scale(.5)',
        },
      ],
      { duration: 420, easing: 'ease-in-out', fill: 'both' },
    )
    pullback.current = pull
    return () => {
      pull.cancel()
      pullback.current = null
    }
  }, [open])
  function close() {
    const dialog = shelf.current
    if (!dialog || dialog.inert) return
    if (!animateBooks()) {
      dismiss()
      return
    }
    dialog.inert = true
    const panel = dialog.querySelector('.shelf-stage')!
    panel.animate(
      [
        { transform: getComputedStyle(panel).transform },
        { transform: 'translateY(-105%)' },
      ],
      { duration: 310, easing: 'ease-in', fill: 'forwards' },
    )
    const fade = dialog.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 420,
      fill: 'forwards',
      easing: 'ease-in',
    })
    pullback.current?.reverse()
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
    const scene = row.current?.closest('.shelf-stage')
    const book = row.current?.children[destination]?.querySelector('button')
    pickup(
      !browsing && scene && book && books[destination] !== current
        ? {
            slot: book.getBoundingClientRect(),
            shelfY: scene.getBoundingClientRect().top,
            tabLabel: books[lifted]?.label ?? current.label,
          }
        : null,
    )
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
      <div className="page-stock" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <header className="running-head">
        <Link to="/app" aria-label="OG Life overview">
          {prefs.title.trim() || 'OG Life'}
        </Link>
        <nav className="book-tabs" aria-label="Books">
          {books.map((book) => (
            <Link
              key={book.id}
              to={book.url}
              aria-current={book.id === screen ? 'page' : undefined}
            >
              {book.label}
            </Link>
          ))}
        </nav>
        {screen === 'home' || screen === 'calendar' || screen === 'personal' ? (
          <span className="folio">{folio(date)}</span>
        ) : (
          <span className="page-label">{current.label}</span>
        )}
        <FullscreenShortcut />
        {onAdd && (
          <button
            className="header-pencil"
            aria-label="Quick add"
            aria-haspopup="dialog"
            onClick={onAdd}
          >
            <svg
              width="16"
              height="20"
              viewBox="0 0 16 20"
              fill="none"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path d="M2 17l1-5L12 2l3 3-9 10zM3 12l3 3m4-11 3 3M2 18l11-.5" />
            </svg>
          </button>
        )}
      </header>
      <button
        className="hold-notch"
        aria-label={current.label + '. Open bookshelf'}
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
        {notch(current.label, 'All books')}
      </button>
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
            <DeskWood />
            <div className="shelf-stage" inert={browsing}>
              <ShelfFrame />
              <div className="book-row" ref={row}>
                {books.map((book, i) => {
                  return (
                    <div
                      key={book.id}
                      className="book-slot"
                      style={slotStyle(i)}
                    >
                      <button
                        aria-current={book.id === screen ? 'page' : undefined}
                        aria-label={book.label}
                        data-lifted={i === lifted || undefined}
                        onPointerEnter={() => setLifted(i)}
                        onPointerLeave={() => setLifted(-1)}
                        onClick={() => choose(book.url)}
                      >
                        <ShelfSpine index={i} label={book.label} />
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
                onClick={() => setBrowsing(true)}
              >
                <b>Shelf index</b>
                <span>Find a page</span>
              </button>
            </div>
            <button
              className="hold-notch"
              hidden={browsing}
              aria-label="Close bookshelf"
              onClick={close}
            >
              {notch(books[lifted]?.label ?? current.label, 'Close')}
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
  const previous = useRef(index)
  const pickup = useRef<PickupPosition | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = stage.current
    const from = previous.current
    const slot = pickup.current
    pickup.current = null
    previous.current = index
    if (!root || !animateBooks()) return
    return openVolume(root, index, from, slot)
  }, [index])
  return (
    <div ref={stage} className="book-stage desk">
      <div className="bookshelf opening-shelf" inert aria-hidden="true">
        <DeskWood />
        <div className="shelf-stage">
          <ShelfFrame />
          <div className="book-row">
            {books.map((book, i) => (
              <div key={book.id} className="book-slot" style={slotStyle(i)}>
                <ShelfSpine index={i} label={book.label} />
              </div>
            ))}
          </div>
          <div className="library-card">
            <b>Shelf index</b>
            <span>Find a page</span>
          </div>
        </div>
        <div className="hold-notch" hidden>
          <i />
          <span />
          <small>Close</small>
        </div>
      </div>
      <div className="moving-spine" aria-hidden="true">
        <ShelfSpine index={index} label={books[index].label} />
      </div>
      <div className="bound-volume">
        <Pickup.Provider
          value={(slot) => {
            pickup.current = slot
          }}
        >
          {children}
        </Pickup.Provider>
        {leaves.map(({ tint }, i) => (
          <Fragment key={i}>
            <div
              aria-hidden="true"
              style={{ backgroundColor: tint, zIndex: 59 - i }}
              className={i ? 'opening-leaf' : 'opening-leaf title-sheet'}
            >
              {i ? <Ruling /> : <span>{books[index].label}</span>}
              <div className="glint" />
            </div>
            <div
              aria-hidden="true"
              style={{ backgroundColor: tint, zIndex: 5 + i }}
              className="leaf-back"
            >
              {i > 0 && <Ruling />}
              <div className="glint" />
            </div>
          </Fragment>
        ))}
        <BookBinding label={books[index].label} cloth={bindings[index].cloth} />
      </div>
      <canvas className="book-canvas" width="1" height="1" aria-hidden="true" />
      <DeskLamp />
    </div>
  )
}
