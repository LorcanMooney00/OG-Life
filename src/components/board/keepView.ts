/** The left of the board, the middle or the right of it. */
export type Side = 'left' | 'middle' | 'right'

type Column = HTMLElement & { dataset: { side: Side } }

/**
 * Keeps the board where the reader looks, whatever comes, goes or grows on it. It
 * starts in the middle.
 */
export function keepView(view: HTMLElement) {
  const columns = [...view.querySelectorAll<Column>('[data-side]')]
  const inUse = () => columns.filter((column) => column.offsetWidth)
  const find = (side: Side): Column =>
    inUse().find(({ dataset }) => dataset.side === side) ?? find('middle')
  /** How far the board is moved for a column to be in front of the reader. The
   * ends of the board may not let it get quite there. */
  const stopOf = (column: Column) => {
    const to = column.offsetLeft + (column.offsetWidth - view.clientWidth) / 2
    return Math.max(0, Math.min(view.scrollWidth - view.clientWidth, to))
  }
  /** Which one is looked at, and how far beside it, as one may stop anywhere. */
  let looking: Side = 'middle'
  let beside = 0
  let width = 0

  const say = (side: Side) => {
    looking = side
    if (view.dataset.looking !== side) view.dataset.looking = side
  }
  const look = () => {
    const away = (column: Column) => view.scrollLeft - stopOf(column)
    // Where all of them are in sight, it is the middle.
    const nearest = inUse().reduce(
      (best, column) =>
        Math.abs(away(column)) < Math.abs(away(best)) ? column : best,
      find('middle'),
    )
    beside = away(nearest)
    say(nearest.dataset.side)
  }
  /** Puts the board back to where it was looked at, if that has moved. */
  const settle = () => {
    const column = find(looking)
    if (column.dataset.side !== looking || view.clientWidth !== width)
      beside = 0
    width = view.clientWidth
    const to = stopOf(column) + beside
    if (Math.abs(view.scrollLeft - to) > 1) view.scrollLeft = to
    say(column.dataset.side)
    // Papers that are shorter than the screen stay in sight beside long ones.
    view.style.setProperty('--room', view.clientHeight + 'px')
    for (const { offsetHeight, style } of inUse())
      style.setProperty('--tall', offsetHeight + 'px')
  }

  const watch = new ResizeObserver(settle)
  for (const el of [view, ...columns]) watch.observe(el)
  view.addEventListener('scroll', look, { passive: true })
  return {
    settle,
    stopOf: (side: Side) => stopOf(find(side)),
    /** Where to straighten it, if it is nearly in front of a column. */
    nearly() {
      const to = view.scrollLeft - beside
      return Math.abs(beside) < view.clientWidth / 3 ? to : undefined
    },
    stop() {
      watch.disconnect()
      view.removeEventListener('scroll', look)
    },
  }
}
