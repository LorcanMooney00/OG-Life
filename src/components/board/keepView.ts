import { Areas, PHONE, type Area, type Column } from './areas'
import { watchHands } from './hands'
import { nearEnd, placed, rangeOf, waysOf } from './hanging'
import type { Mover } from './mover'
import { isAway } from './moving'
import { drawnOf, type Drawn } from './place'
import { between, type Box, type Point, type Span } from './rest'

/** A line begins further in than its column. */
const BESIDE = 24
/** So far from the edge of the screen a column begins that there isn't room for. It is the
 * same as in `scroll-padding`. */
const EDGE = 16
/** And so far from it what is written on the board begins or ends on a wide screen. */
const MARGIN = 40
/** So often it is asked whether the reader is still busy, if anything waits for that. */
const AGAIN = 500
/** What comes later may be under what there is today by now, or all that is left there. */
const ELSE: Partial<Record<Area, Area>> = { soon: 'today', today: 'soon' }

/**
 * Keeps the board where the reader looks, whatever comes, goes or grows on it, and as
 * large as they have it. It starts at Goals.
 */
export function keepView(
  view: HTMLElement,
  mover: Pick<Mover, 'zoom' | 'tell'>,
) {
  const areas = new Areas(view)
  const room = view.querySelector<HTMLElement>('.board-room')!
  const board = view.querySelector<HTMLElement>('.whiteboard')!
  const hands = watchHands(view)
  let columns: Column[] = []
  /** How far the board is moved for each of them to be in front of the reader, and for
   * its top to be where it belongs, when it is that large. */
  let stops: number[] = []
  /** The same for each of them to be in the middle, whether the board goes that far. */
  let middles: number[] = []
  /** And how much of the screen is on either side of each of them then. */
  let spare: number[] = []
  let top = 0
  let zoom = 1
  let drawn: Drawn
  /** Which one is looked at, how far beside its middle, and how far up or down. */
  type Looking = { area: Area; nth: number; beside: number; below: number }
  let looking: Looking = { area: 'goals', nth: 0, beside: 0, below: 0 }
  /** What was looked at when the phone was turned, and how wide the view was. It is there
   * again once that is turned back, if nobody has moved it from where it was put. */
  let unturned: { width: number; looking: Looking } | undefined
  let put: Point = [0, 0]
  /** Where the middle of that column was at the time, how wide the view was, and how far
   * down in it the board begins. The ends of the board come and go with other columns. */
  let stood = 0
  let width = 0
  let hung = 0
  let later = 0
  let soon = 0
  /** Whether it is still where it started, as nobody has moved it yet. */
  let isNew = true

  const ways = () => waysOf(view, room, board)
  /** The ends of the board may not let a column get quite in front of the reader. Nor is
   * there empty white at one end of a wide screen, while something is cut off at the other:
   * if there is room for all that is written, all of it is in sight. */
  const middleOf = ({ left, right }: Box, [across] = ways(), size = 1) =>
    placed((left + right) / 2, size, across) - across.sight / 2
  const stopOf = (column: Box, now = ways(), size = 1) => {
    const [across] = now
    const edge = (across.sight - across.screen) / 2 + MARGIN
    const ends = [
      placed(columns[0].left, size, across) - edge,
      placed(columns.at(-1)!.right, size, across) - across.sight + edge,
    ]
    const middle = middleOf(column, now, size)
    const isWide = across.screen >= PHONE
    return between(
      isWide ? between(middle, Math.min(...ends), Math.max(...ends)) : middle,
      ...rangeOf(across, size).board,
    )
  }
  const measure = () => {
    const now = ways()
    ;({ zoom } = mover)
    stops = columns.map((column) => stopOf(column, now, zoom))
    middles = columns.map((column) => middleOf(column, now, zoom))
    spare = columns.map(
      ({ left, right }) => (now[0].screen - zoom * (right - left)) / 2,
    )
    top = nearEnd(now[1], zoom)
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
  /** Which column is the nearest. Where all of them are in sight, it is Goals. A smaller
   * board has more of them in sight, but can't be moved as far: several have the same stop
   * at its end then, and only what is in the middle is looked at. */
  const nearest = () => {
    const spots = zoom < 1 ? middles : stops
    const away = spots.map((spot) => Math.abs(view.scrollLeft - spot))
    const least = Math.min(...away)
    return away[home()] === least ? home() : away.indexOf(least)
  }
  const look = () => {
    // It has another size, which moved it before `settle` heard of it.
    if (view.clientWidth !== width || room.offsetTop !== hung) return
    const { scrollLeft: x, scrollTop: y } = view
    const isPut = Math.hypot(x - put[0], y - put[1]) < 1
    if (!isPut || mover.zoom !== zoom) {
      unturned = undefined
      isNew = false
    }
    if (mover.zoom !== zoom) measure()
    const at = nearest()
    const { area, nth } = columns[at]
    stood = middles[at]
    looking = { area, nth, beside: x - stood, below: y - top }
  }
  /** Lays the board out, and puts it back to where it was looked at. */
  const settle = () => {
    const mood = hands.mood()
    const isWanting = areas.arrange(mood)
    changes.takeRecords()
    clearTimeout(later)
    if (isWanting) later = window.setTimeout(tidy, AGAIN)
    // Whether they had gone further along in that column than where it begins.
    const isFurther = looking.beside > spare[find()]
    const [had, were] = [columns, middles]
    columns = areas.columns()
    const was = top
    measure()
    drawn = drawnOf(view, columns)
    // The head of the page hangs over Goals, which are what is written in green.
    board.style.setProperty('--goals', drawn.pens.green + 'px')
    cancelAnimationFrame(soon)
    soon = requestAnimationFrame(watchRows)

    const isTurned = view.clientWidth !== width
    if (isTurned && width) unturned ??= { width, looking }
    const isBack = isTurned && unturned?.width === view.clientWidth
    if (isBack) ({ looking } = unturned!)
    const at = find()
    const { area, nth } = columns[at]
    const isIt = (one: Pick<Column, 'area' | 'nth'>) =>
      one.area === area && one.nth === nth
    const isSame = isIt(looking)
    // The lists come one after another, and there may only be room for some of them.
    const isComing = isNew && mood === 'opening'
    const isStill = !isTurned && isSame && middles[at] === stood && top === was
    // Nothing has moved it but the reader, which Safari only tells later.
    if (isStill && !isComing) look()
    else {
      stood = middles[at]
      const free = spare[at] - EDGE
      // Without room for all of it, it is read from its beginning.
      const begins = Math.min(0, free)
      /** In front of the reader, as far as the board goes. */
      const front = stops[at] - stood + begins
      let { beside, below } = looking
      if (isTurned && !isBack) {
        const isOn = isSame && isFurther && begins
        beside = isOn ? between(beside, begins, -begins) : front
        // There may be less of the wall for this screen above the board and below it.
        const [, down] = ways()
        const to = between(top + below, ...rangeOf(down, zoom).wall)
        below = zoom === 1 ? 0 : to - top
      } else if (!isSame) {
        // It has gone. What has taken its place only moves until all of that is in sight.
        const i = had.findIndex(isIt)
        const from = i < 0 ? front : view.scrollLeft - were[i]
        beside = begins ? front : between(from, -free, free)
      } else if (isComing) beside = front
      width = view.clientWidth
      hung = room.offsetTop
      // Left there, it stays, even if the wall ends sooner now without some of the columns.
      view.scrollLeft = stood + beside
      view.scrollTop = top + below
      const [x, y] = (put = [view.scrollLeft, view.scrollTop])
      looking = { area, nth, beside: x - stood, below: y - top }
    }
    if (!isAway(view)) mover.tell()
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
    /** For each picture in which the reader has moved it, or made it larger. */
    look,
    /** Where it is at its usual size with Goals in front of the reader. */
    home: (): Point => [stopOf(columns[home()]), room.offsetTop],
    /** The same with the column that is there, or the nearest one, and so far down. */
    front([x, y]: Point): Point {
      const away = ({ left, right }: Box) => Math.max(left - x, x - right, 0)
      const nearest = columns.reduce((a, b) => (away(b) < away(a) ? b : a))
      const [, down] = ways()
      const { board } = rangeOf(down, 1)
      return [stopOf(nearest), between(y - down.sight / 2, ...board)]
    },
    /** From where the first column begins to where the last one ends. */
    written: (): Span => [columns[0].left, columns.at(-1)!.right],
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
