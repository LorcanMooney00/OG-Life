import {
  useLayoutEffect,
  useReducer,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'
import { bookAt, indexOf } from '../lib/addresses'
import { animateBooks } from '../lib/bookAnimation'
import { hasReplaced } from '../lib/newVersion'
import { ONE_PRESS } from '../lib/onePress'
import { isAppleTouch, turnsToBoard } from '../lib/turnsToBoard'
import { dressLibrary, prepareLibrary, readyLibrary } from '../scene/library'
import { TurnProvider } from './shelf/board'
import { useCovers } from './useCovers'
import { WallBeside } from './WallBeside'
import './Turn.css'

/** Ignores the click that belongs to the press happening now, and the next ones
 * for as long as the page is still on its way. */
function dropClick(root: HTMLElement) {
  function drop(e: MouseEvent) {
    if (!e.detail) return
    e.preventDefault()
    e.stopPropagation()
  }
  function next() {
    if (readyLibrary()?.covering) return
    root.removeEventListener('click', drop, true)
    window.removeEventListener('pointerdown', next, true)
  }
  root.addEventListener('click', drop, true)
  window.addEventListener('pointerdown', next, true)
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
  // The Overview is no book but the board that stands beside the bookcase.
  const isBoard = index === indexOf('home')
  const previous = useRef(index)
  const stage = useRef<HTMLDivElement>(null)
  /** How often the shelf was closed again beside the open board. */
  const [turns, turn] = useReducer((n: number) => n + 1, 0)
  const turned = useRef(turns)
  useLayoutEffect(() => {
    const root = stage.current
    const from = previous.current
    const again = turns !== turned.current
    const launch = from === index && !again
    previous.current = index
    turned.current = turns
    if (!root) return
    const isStill = isBoard ? !turnsToBoard() : !animateBooks()
    if (isStill || (hasReplaced && launch)) {
      const library = readyLibrary()
      if (library) library.picked = false
      if (isAppleTouch()) return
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
      root!.toggleAttribute('data-picked', library.picked && !isBoard)
      if (library.picked || again) began = performance.now()
      const page = root!.querySelector<HTMLElement>('.bound-volume')!
      if (isBoard) {
        stop = library.turnToBoard(root!, page, { launch, again }, finish)
        return
      }
      const style = getComputedStyle(root!)
      const colour = (name: string) => style.getPropertyValue(name).trim()
      stop = library.openBook(
        root!,
        page.getBoundingClientRect(),
        index,
        {
          launch,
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
  }, [index, isBoard, turns])
  return (
    <TurnProvider value={turn}>
      <div
        ref={stage}
        className="book-stage desk"
        data-board={isBoard || undefined}
        style={{ '--binding': cover.cloth } as CSSProperties}
      >
        {isBoard && <WallBeside />}
        <div className="bound-volume">{children}</div>
        <div
          className="hold-notch leaving-notch"
          aria-hidden="true"
          // On the way to the board it is there instead of the page's own.
          onPointerDown={() => {
            const own = '.app-frame > .hold-notch'
            if (isBoard) stage.current!.querySelector<HTMLElement>(own)!.click()
          }}
        >
          <i />
          <span>{cover.name}</span>
          <small>{isBoard ? 'All books' : 'Close'}</small>
        </div>
      </div>
    </TurnProvider>
  )
}
