import { Areas, type Area, type Column } from './areas'
import { CALM, watchHands } from './hands'
import { putThere } from './putThere'
import type { Box, Wall } from './rest'

/** A line begins further in than its column. */
const BESIDE = 24
/** From here on several columns are in sight at once. */
const WIDE = 681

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
  /** Which one is looked at, and how far beside it, as on the way to another. */
  let looking: { area: Area; nth: number } = { area: 'goals', nth: 0 }
  let beside = 0
  /** Where that column stood at the time, and how wide the view was. */
  let stood = 0
  let width = 0
  let later = 0

  /** How much more of the room it shows on each side, while the reader is on the way
   * to it. That changes nothing about where they look. */
  const beyond = () => Number(view.dataset.beyond ?? 0)
  const widthOf = () => view.clientWidth - 2 * beyond()
  /** How far the board is moved for a column to be in front of the reader. The
   * ends of the board may not let it get quite there. */
  const stopOf = ({ left, right }: Box) => {
    const to = (left + right - view.clientWidth) / 2
    return Math.max(0, Math.min(view.scrollWidth - view.clientWidth, to))
  }
  const home = () => columns.findIndex(({ area }) => area === 'goals')
  /** The column that was looked at, or what is left of its area, or else Goals. */
  const find = () => {
    const same = columns.filter(({ area }) => area === looking.area)
    const column = same[Math.min(looking.nth, same.length - 1)]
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
    if (isWanting) later = window.setTimeout(tidy, CALM)
    columns = areas.columns
    stops = columns.map(stopOf)
    there.pens(columns)
    for (const { rows } of columns) for (const { el } of rows) watch.observe(el)

    const at = find()
    const { area, nth } = columns[at]
    const isSame =
      area === looking.area && nth === looking.nth && widthOf() === width
    // Nothing has moved it but the reader, which Safari only tells later.
    if (isSame && stops[at] === stood) look()
    else {
      if (!isSame) beside = 0
      width = widthOf()
      stood = stops[at]
      view.scrollLeft = stood + beside
      say(at)
    }
    if (!('beyond' in view.dataset)) settled()
  }
  const tidy = () => {
    if (hands.mood() !== 'busy') return settle()
    later = window.setTimeout(tidy, CALM)
  }
  /** What of the board one can come to rest at. */
  const wall = (): Wall => {
    const beside = -view.offsetLeft
    const over = -view.offsetTop
    const { clientWidth, clientHeight, scrollWidth, scrollHeight } = view
    const { paddingTop } = getComputedStyle(view.parentElement!)
    const { offsetHeight: tab } =
      document.querySelector<HTMLElement>('.app-frame > .hold-notch')!
    return {
      end: [scrollWidth - clientWidth, scrollHeight - clientHeight],
      stops,
      isWide: clientWidth - 2 * beside >= WIDE,
      writing: columns.map(({ left, top, right, bottom }) => ({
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
    attributeFilter: ['data-sign', 'data-news'],
  })
  const watch = new ResizeObserver(settle)
  watch.observe(view)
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
    stop() {
      clearTimeout(later)
      changes.disconnect()
      watch.disconnect()
      hands.stop()
      view.removeEventListener('scroll', look)
    },
  }
}
