import type { Box, Wall } from './rest'

/** The left of the board, the middle or the right of it. */
export type Side = 'left' | 'middle' | 'right'

type Column = HTMLElement & { dataset: { side: Side } }

/** A line begins further in than its column. */
const BESIDE = 24

/**
 * Keeps the board where the reader looks, whatever comes, goes or grows on it. It
 * starts in the middle.
 */
export function keepView(view: HTMLElement, settled: () => void) {
  const columns = [...view.querySelectorAll<Column>('[data-side]')]
  const inUse = () => columns.filter((column) => column.offsetWidth)
  const middle = columns.find(({ dataset }) => dataset.side === 'middle')!
  const find = (side: Side) =>
    inUse().find(({ dataset }) => dataset.side === side) ?? middle
  /** How much more of the room it shows on each side, while the reader is on the way
   * to it. That changes nothing about where they look. */
  const beyond = () => Number(view.dataset.beyond ?? 0)
  const widthOf = () => view.clientWidth - 2 * beyond()
  /** How far a column is from the left end of the wall and from its top, however far
   * the reader has stepped back. */
  const leftOf = (el: HTMLElement): number => {
    const parent = el.offsetParent as HTMLElement | null
    return el.offsetLeft + (parent && parent !== view ? leftOf(parent) : 0)
  }
  const topOf = (el: HTMLElement): number => {
    const parent = el.offsetParent as HTMLElement | null
    return el.offsetTop + (parent && parent !== view ? topOf(parent) : 0)
  }
  /** How far the board is moved for a column to be in front of the reader. The
   * ends of the board may not let it get quite there. */
  const stopOf = (column: Column) => {
    const to = leftOf(column) + (column.offsetWidth - view.clientWidth) / 2
    return Math.max(0, Math.min(view.scrollWidth - view.clientWidth, to))
  }
  /** Which one is looked at, and how far beside it, as on the way to another. */
  let looking: Side = 'middle'
  let beside = 0
  /** Where that column stood at the time, and how wide the view was. */
  let stood = 0
  let width = 0

  const say = (side: Side) => {
    looking = side
    if (view.dataset.looking !== side) view.dataset.looking = side
  }
  const look = () => {
    // It has another size, which moved it before `settle` heard of it.
    if (view.clientWidth !== width) return
    const away = (column: Column) => view.scrollLeft - stopOf(column)
    // Where all of them are in sight, it is the middle.
    const nearest = inUse().reduce(
      (best, column) =>
        Math.abs(away(column)) < Math.abs(away(best)) ? column : best,
      middle,
    )
    beside = away(nearest)
    stood = stopOf(nearest)
    say(nearest.dataset.side)
  }
  /** Puts the board back to where it was looked at, if that has moved. */
  const settle = () => {
    const column = find(looking)
    const isSame = column.dataset.side === looking && widthOf() === width
    // Nothing has moved it but the reader, which Safari only tells later.
    if (isSame && stopOf(column) === stood) look()
    else {
      if (!isSame) beside = 0
      width = widthOf()
      stood = stopOf(column)
      view.scrollLeft = stood + beside
      say(column.dataset.side)
    }
    if (!('beyond' in view.dataset)) settled()
  }
  /** What of the board one can come to rest at. */
  const wall = (): Wall => {
    const beside = -view.offsetLeft
    const over = -view.offsetTop
    const { clientWidth, clientHeight, scrollWidth, scrollHeight } = view
    const { paddingTop } = getComputedStyle(view.parentElement!)
    const { offsetHeight: tab } =
      document.querySelector<HTMLElement>('.app-frame > .hold-notch')!
    const written = inUse()
    return {
      end: [scrollWidth - clientWidth, scrollHeight - clientHeight],
      stops: written.map(stopOf),
      writing: written.map((el): Box => {
        const [left, top] = [leftOf(el) - beside, topOf(el) - over]
        const { offsetWidth, offsetHeight } = el
        return {
          ...{ left, top },
          ...{ right: left + offsetWidth, bottom: top + offsetHeight },
        }
      }),
      sight: {
        ...{ left: 0, right: clientWidth - 2 * beside },
        top: parseFloat(paddingTop),
        bottom: clientHeight - 2 * over - tab,
      },
    }
  }

  const watch = new ResizeObserver(settle)
  for (const el of [view, ...columns]) watch.observe(el)
  view.addEventListener('scroll', look, { passive: true })
  return {
    settle,
    stopOf: (side: Side) => stopOf(find(side)),
    /** Right in front of a column, if it is only a little beside that. */
    straight: (x: number) =>
      inUse()
        .map(stopOf)
        .find((stop) => Math.abs(stop - x) < BESIDE) ?? x,
    wall,
    stop() {
      watch.disconnect()
      view.removeEventListener('scroll', look)
    },
  }
}
