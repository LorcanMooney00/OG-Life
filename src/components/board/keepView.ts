import { Areas, type Area, type Column } from './areas'
import { watchHands } from './hands'
import { isAway } from './mover'
import { drawnOf, type Drawn } from './place'
import { putThere } from './putThere'
import { acrossOf, between, type Box, type Wall } from './rest'

/** A line begins further in than its column. */
const BESIDE = 24
/** From here on several columns are in sight at once. */
const WIDE = 681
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
  const there = putThere(view)
  const hands = watchHands(view)
  let columns: Column[] = []
  let stops: number[] = []
  let across: Wall['across'] = [0, 0]
  let drawn: Drawn
  /** Which one is looked at, and how far beside it, as on the way to another. */
  let looking: { area: Area; nth: number } = { area: 'goals', nth: 0 }
  let beside = 0
  /** Where that column stood at the time, and how wide the view was. */
  let stood = 0
  let width = 0
  let later = 0
  let soon = 0

  const frontOf = ({ left, right }: Box) =>
    (left + right - view.clientWidth) / 2
  /** How far the board is moved for a column to be in front of the reader. The
   * ends of the board may not let it get quite there. */
  const stopOf = (column: Box) => between(frontOf(column), ...across)
  const home = () => columns.findIndex(({ area }) => area === 'goals')
  /** The column that was looked at, or what is left of its area, or else Goals. */
  const find = () => {
    const of = (name?: Area) => columns.filter(({ area }) => area === name)
    const there = of(looking.area)
    const same = there.length ? there : of(ELSE[looking.area])
    const column = same.find(({ nth }) => nth === looking.nth) ?? same.at(-1)
    return column ? columns.indexOf(column) : home()
  }
  const say = (at: number) => {
    const { area, nth } = columns[at]
    looking = { area, nth }
    there.signs(columns, at)
  }
  /** Which column is the nearest. Where all of them are in sight, it is Goals. */
  const nearest = () => {
    const away = stops.map((stop) => Math.abs(view.scrollLeft - stop))
    const least = Math.min(...away)
    return away[home()] === least ? home() : away.indexOf(least)
  }
  const look = () => {
    // It has another size, which moved it before `settle` heard of it.
    if (view.clientWidth !== width) return
    const at = nearest()
    beside = view.scrollLeft - stops[at]
    stood = stops[at]
    say(at)
  }
  /** Lays the board out, and puts it back to where it was looked at. */
  const settle = () => {
    const isWanting = areas.arrange(hands.mood())
    changes.takeRecords()
    clearTimeout(later)
    if (isWanting) later = window.setTimeout(tidy, AGAIN)
    columns = areas.columns()
    const { scrollWidth, clientWidth: wide } = view
    const wall = { end: scrollWidth - wide, around: areas.around(), wide }
    across = acrossOf(columns, frontOf(columns[home()]), wall)
    stops = columns.map(stopOf)
    drawn = drawnOf(view, columns)
    there.head(drawn.pens)
    cancelAnimationFrame(soon)
    soon = requestAnimationFrame(watchRows)

    const at = find()
    const { area, nth } = columns[at]
    const isSame =
      area === looking.area && nth === looking.nth && view.clientWidth === width
    // Nothing has moved it but the reader, which Safari only tells later.
    if (isSame && stops[at] === stood) look()
    else {
      if (!isSame) beside = 0
      width = view.clientWidth
      stood = stops[at]
      view.scrollLeft = stood + beside
      say(at)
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
  /** What of the board one can come to rest at. */
  const wall = (): Wall => {
    const beside = -view.offsetLeft
    const over = -view.offsetTop
    const { clientWidth, clientHeight, scrollHeight } = view
    const { paddingTop } = getComputedStyle(view.parentElement!)
    const { offsetHeight: tab } = document.querySelector<HTMLElement>(
      '.app-frame > .hold-notch',
    )!
    const written = columns.filter(({ rows }) => rows.length)
    return {
      across,
      down: scrollHeight - clientHeight,
      stops: written.map(stopOf),
      isWide: clientWidth - 2 * beside >= WIDE,
      writing: written.map(({ left, top, right, bottom }) => ({
        ...{ left: left - beside, right: right - beside },
        ...{ top: top - over, bottom: bottom - over },
      })),
      sight: {
        ...{ left: 0, right: clientWidth - 2 * beside },
        top: parseFloat(paddingTop),
        bottom: clientHeight - 2 * over - tab,
      },
    }
  }

  const changes = new MutationObserver(settle)
  changes.observe(view.querySelector('.board-surface')!, {
    ...{ subtree: true, childList: true, characterData: true },
    attributeFilter: ['data-sign'],
  })
  const watch = new ResizeObserver(settle)
  const watched = new Set<HTMLElement>()
  watch.observe(view)
  // A notice makes room for itself in there, without any change to the view.
  watch.observe(view.querySelector('.board-room')!)
  view.addEventListener('scroll', look, { passive: true })
  settle()
  return {
    /** If something has changed that it hasn't heard of yet. */
    settle() {
      if (changes.takeRecords().length) settle()
    },
    home: () => stops[home()],
    /** Where a sign leads to. */
    beyondSign: (way: -1 | 1) => stops[there.to(way) ?? find()],
    /** Right in front of a column, if it is only a little beside that. */
    straight: (x: number) =>
      stops.find((stop) => Math.abs(stop - x) < BESIDE) ?? x,
    wall,
    across: () => across,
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
