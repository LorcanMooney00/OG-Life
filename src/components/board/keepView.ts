import { Areas, type Area, type Column } from './areas'
import { watchHands } from './hands'
import { isAway } from './mover'
import { drawnOf, type Drawn } from './place'
import { between, type Box, type Span } from './rest'

/** A line begins further in than its column. */
const BESIDE = 24
/** So often it is asked whether the reader is still busy, if anything waits for that. */
const AGAIN = 500
/** What comes later may be under what there is today by now, or all that is left there. */
const ELSE: Partial<Record<Area, Area>> = { soon: 'today', today: 'soon' }

/**
 * Keeps the board where the reader looks, whatever comes, goes or grows on it. It
 * starts at Goals.
 */
export function keepView(view: HTMLElement, settled: () => void) {
  const areas = new Areas(view)
  const room = view.querySelector<HTMLElement>('.board-room')!
  const board = view.querySelector<HTMLElement>('.whiteboard')!
  const hands = watchHands(view)
  let columns: Column[] = []
  /** How far the board is moved for each of them to be in front of the reader, and for
   * its top to be where it belongs. */
  let stops: number[] = []
  let top = 0
  let drawn: Drawn
  /** Which one is looked at, how far beside it, and how far up or down. */
  let looking: { area: Area; nth: number } = { area: 'goals', nth: 0 }
  let beside = 0
  let below = 0
  /** Where that column stood at the time, and how wide the view was. */
  let stood = 0
  let width = 0
  let later = 0
  let soon = 0

  /** The ends of the board may not let a column get quite in front of the reader. */
  const stopOf = ({ left, right }: Box) => {
    const { offsetLeft, offsetWidth } = room
    const { clientWidth } = view
    const end = offsetLeft + offsetWidth - clientWidth
    return between((left + right - clientWidth) / 2, offsetLeft, end)
  }
  const home = () => columns.findIndex(({ area }) => area === 'goals')
  /** The column that was looked at, or what is left of its area, or else Goals. */
  const find = () => {
    const of = (name?: Area) => columns.filter(({ area }) => area === name)
    const there = of(looking.area)
    const same = there.length ? there : of(ELSE[looking.area])
    const column = same.find(({ nth }) => nth === looking.nth) ?? same.at(-1)
    return column ? columns.indexOf(column) : home()
  }
  /** Which column is the nearest. Where all of them are in sight, it is Goals. */
  const nearest = () => {
    const away = stops.map((stop) => Math.abs(view.scrollLeft - stop))
    const least = Math.min(...away)
    return away[home()] === least ? home() : away.indexOf(least)
  }
  const look = () => {
    // It has another size, which moved it before `settle` heard of it.
    if (view.clientWidth !== width || room.offsetTop !== top) return
    const at = nearest()
    const { area, nth } = columns[at]
    looking = { area, nth }
    stood = stops[at]
    beside = view.scrollLeft - stood
    below = view.scrollTop - top
  }
  /** Lays the board out, and puts it back to where it was looked at. */
  const settle = () => {
    const isWanting = areas.arrange(hands.mood())
    changes.takeRecords()
    clearTimeout(later)
    if (isWanting) later = window.setTimeout(tidy, AGAIN)
    columns = areas.columns()
    stops = columns.map(stopOf)
    drawn = drawnOf(view, columns)
    // The head of the page hangs over Goals, which are what is written in green.
    board.style.setProperty('--goals', drawn.pens.green + 'px')
    cancelAnimationFrame(soon)
    soon = requestAnimationFrame(watchRows)

    const at = find()
    const { area, nth } = columns[at]
    const isWide = view.clientWidth === width
    const isSame = isWide && area === looking.area && nth === looking.nth
    // Nothing has moved it but the reader, which Safari only tells later.
    if (isSame && stops[at] === stood && room.offsetTop === top) look()
    else {
      if (!isSame) beside = 0
      if (!isWide) below = 0
      width = view.clientWidth
      top = room.offsetTop
      stood = stops[at]
      looking = { area, nth }
      view.scrollLeft = stood + beside
      view.scrollTop = top + below
    }
    if (!isAway(view)) settled()
  }
  /** Any of them can get taller, as when choices open under a line. Not right away, as
   * nothing new can be watched while it is told of what has changed. */
  const watchRows = () => {
    const rows = columns.flatMap((column) => column.rows.map(({ el }) => el))
    for (const el of watched)
      if (!rows.includes(el)) {
        watch.unobserve(el)
        watched.delete(el)
      }
    for (const el of rows)
      if (!watched.has(el)) {
        watched.add(el)
        watch.observe(el)
      }
  }
  /** Rows may change their columns as soon as the reader isn't busy any more. */
  const tidy = () => {
    if (hands.mood() !== 'busy') return settle()
    later = window.setTimeout(tidy, AGAIN)
  }

  const changes = new MutationObserver(settle)
  changes.observe(view.querySelector('.board-surface')!, {
    ...{ subtree: true, childList: true, characterData: true },
  })
  const watch = new ResizeObserver(settle)
  const watched = new Set<HTMLElement>()
  watch.observe(view)
  // A notice makes room for itself in there, without any change to the view.
  watch.observe(room)
  view.addEventListener('scroll', look, { passive: true })
  settle()
  return {
    /** If something has changed that it hasn't heard of yet. */
    settle() {
      if (changes.takeRecords().length) settle()
    },
    home: () => ({ left: stops[home()], top }),
    /** From where the first column begins in the middle of the view to where the last one
     * ends there. */
    written: (): Span => {
      const half = view.clientWidth / 2
      return [columns[0].left - half, columns.at(-1)!.right - half]
    },
    /** Right in front of a column, if it is only a little beside that. */
    straight: (x: number) =>
      stops.find((stop) => Math.abs(stop - x) < BESIDE) ?? x,
    drawn: () => drawn,
    stop() {
      clearTimeout(later)
      cancelAnimationFrame(soon)
      changes.disconnect()
      watch.disconnect()
      hands.stop()
      view.removeEventListener('scroll', look)
    },
  }
}
