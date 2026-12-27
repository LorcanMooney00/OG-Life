import { asLaid } from './asLaid'
import { placed, rangeOf, waysOf } from './hanging'
import type { Mover } from './mover'
import { between, both, type Point, type Span } from '../../lib/hands/rest'

/** What takes words, and not only a tick or a pick. */
const WRITTEN = 'input:not([type="checkbox"], [type="radio"]), textarea'

/** How large the board is for whoever writes on a line that is so wide: no larger than
 * that all of the line is in sight, and never any smaller than usual for that. */
export const largeFor = (width: number, room: number, zoom: number) =>
  Math.min(zoom, Math.max(1, room / width))

/**
 * What of the view is free for a line, across and down, on a board that is so large. It is
 * the same that the browser goes by (`scroll-padding`), but for the choices under a line,
 * which are as much larger as the line is.
 */
function freeOf(view: HTMLElement, size = 1): [Span, Span] {
  const style = getComputedStyle(view)
  const [left, top, right, bottom, choices] = [
    ...[style.scrollPaddingLeft, style.scrollPaddingTop],
    ...[style.scrollPaddingRight, style.scrollPaddingBottom],
    style.getPropertyValue('--choices'),
  ].map(parseFloat)
  const { clientWidth, clientHeight } = view
  return [
    [left, clientWidth - right],
    [top, clientHeight - bottom - (size - 1) * choices],
  ]
}

/**
 * Brings a line into sight that gets the pen, or that the keyboard goes to. On a board of
 * its usual size the browser does that. On a larger one the reader also walks back from a
 * line that they write on until they see all of it, and from far away they walk up to it.
 * It stays as high up on the screen as it is, if there is room for it.
 */
export function bringLine(line: Element, mover: Mover) {
  const { zoom, scale, goal, isSmall } = mover
  const view = line.closest<HTMLElement>('.board')!
  const isWritten = line.matches(WRITTEN)
  // With the button at its end.
  const all = (isWritten && line.closest('form')) || line
  const [room, board] = ['.board-room', '.whiteboard'].map((part) =>
    view.querySelector<HTMLElement>(part)!,
  )
  const [across, down] = asLaid(board, () =>
    [all, line].map((el) => el.getBoundingClientRect()),
  )
  const middle: Point = [
    (across.left + across.right) / 2,
    (down.top + down.bottom) / 2,
  ]
  /** How large it is where the board has its usual size. */
  const [width, height] = [across.width, down.height].map(
    (long) => long / zoom / scale,
  )

  const [[near, far]] = freeOf(view)
  const large = isWritten ? largeFor(width, far - near, goal) : goal
  const size = isSmall ? 1 : large
  if (size === zoom && (size === 1 || !isWritten)) {
    // One that is wider than the screen is read from its beginning.
    const inline = size * width > far - near ? 'start' : 'nearest'
    return line.scrollIntoView({ block: 'nearest', inline })
  }

  const ways = waysOf(view, room, board)
  const free = freeOf(view, size)
  const half: Point = [(size * width) / 2, (size * height) / 2]
  const seen = view.getBoundingClientRect()
  const frame = view.parentElement!.getBoundingClientRect()
  /** Where the view begins on the screen now, and where without a step back. */
  const now: Point = [seen.left, seen.top]
  const usual: Point = [
    frame.left + view.offsetLeft,
    frame.top + view.offsetTop,
  ]
  const gone: Point = [view.scrollLeft, view.scrollTop]
  const to = both((i) => {
    const way = ways[i]
    // Where it is on the board as that is laid out.
    const spot = (middle[i] - now[i]) / scale + gone[i]
    const under = way.from + (spot - way.from) / zoom
    const [least, most] = free[i]
    const inView = middle[i] - usual[i]
    const at = between(inView, least + half[i], most - half[i])
    // Between two dots of the screen the writing would be blurred.
    const to = Math.round(placed(under, size, way) - at)
    return between(to, ...rangeOf(way, size).wall)
  })
  if (isWritten) mover.goToPen(to, size)
  else mover.goTo(to, size)
}
