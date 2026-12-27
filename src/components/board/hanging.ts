import { between, type Point, type Range, type Span } from './rest'

/** As large as the board gets, and as small on a large screen. */
export const LARGEST = 2
const SMALLEST = 0.3
/** On any other it gets so small that the bookcase is in sight beside it, or nobody would
 * find the way there. That begins so far from the board, around the corner. */
const APART = 330
/** How much of the screen it takes there: nearly a third of it on a laptop, and hardly
 * anything on a phone, which has no room for more. */
const bookcaseOn = (screen: number) => 0.32 * screen - 104
/** But never any smaller than this. */
const TINIEST = 0.1
/** From the ends of the board one can look on over the wall, so much further to either
 * side, up and down, as parts of the screen. On a phone the headings are still there
 * then. */
const ASIDE = { wide: 0.28, high: 0.18 }
const UP = 0.13
const DOWN = 0.09
/** Whoever sees it from further away can have it anywhere on the screen, until no more of
 * that is left than this part. It is so from this size on. */
const LEFT = 0.25
const FAR = 0.5

/** How the board hangs in its scroller, across or down, as it is laid out. However large
 * the reader has it, that stays the same. */
export type Way = {
  /** Where the wall right around it begins. All of it grows from there. */
  from: number
  /** How far in there the board begins, how large it is, and what comes after it. */
  before: number
  size: number
  after: number
  /** How much the scroller shows, and the screen in the middle of that. */
  sight: number
  screen: number
  /** How far one can look on over the wall at either end. */
  look: Span
}

export function waysOf(
  view: HTMLElement,
  room: HTMLElement,
  board: HTMLElement,
): [across: Way, down: Way] {
  const { clientWidth, clientHeight } = view.parentElement!
  const aside = Math.min(ASIDE.wide * clientWidth, ASIDE.high * clientHeight)
  const way = (from: number, all: number, before: number, size: number) => ({
    ...{ from, before, size, after: all - before - size },
  })
  return [
    {
      ...way(
        ...[room.offsetLeft, room.offsetWidth],
        ...[board.offsetLeft, board.offsetWidth],
      ),
      ...{ sight: view.clientWidth, screen: clientWidth, look: [aside, aside] },
    },
    {
      ...way(
        ...[room.offsetTop, room.offsetHeight],
        ...[board.offsetTop, board.offsetHeight],
      ),
      ...{ sight: view.clientHeight, screen: clientHeight },
      look: [UP * clientHeight, DOWN * clientHeight],
    },
  ]
}

/** Where a spot of the layout is in the scroller when the board is that large. */
export const placed = (at: number, zoom: number, { from }: Way) =>
  from + zoom * (at - from)

/** Where the scroller is when the board begins right at the edge of the screen, or ends
 * there, with as much of the wall beside it as ever. */
export const nearEnd = ({ from, before }: Way, zoom: number) =>
  from - (1 - zoom) * before
const farEnd = ({ from, before, size, after, sight }: Way, zoom: number) =>
  from + zoom * (before + size) + after - sight

const mix = (a: number, b: number, part: number) => a + (b - a) * part

/** How far it can be moved when it is that large, with something `written` from there to
 * there. */
export function rangeOf(way: Way, zoom: number, written?: Span): Range {
  const { from, before, size, sight, screen, look } = way
  const [near, far] = [nearEnd(way, zoom), farEnd(way, zoom)]
  // One that is smaller than the screen is in sight from one end to the other.
  const board: Span = near < far ? [near, far] : [far, near]
  const isFar = between((1 - zoom) / (1 - FAR), 0, 1)
  const edge = (sight - screen) / 2
  const last = from + zoom * before - edge - (1 - LEFT) * screen
  const first = from + zoom * (before + size) - edge - LEFT * screen
  const wall: Span = [
    Math.min(board[0], mix(near - look[0], last, isFar)),
    Math.max(board[1], mix(far + look[1], first, isFar)),
  ]
  return {
    written: written
      ? [between(written[0], ...board), between(written[1], ...board)]
      : board,
    board,
    wall: [Math.round(wall[0]), Math.round(wall[1])],
  }
}

/** How small the reader can make it: until all of it is in sight, and beside it the
 * bookcase. */
export function leastOf([{ screen, size: wide }, down]: [Way, Way]) {
  const { sight, before, after, size } = down
  const least = Math.min(
    SMALLEST,
    (screen / 2 - bookcaseOn(screen)) / (wide / 2 + APART),
    (sight - before - after) / size,
  )
  // A window may have no room for any of it, as with a keyboard on a phone on its side.
  return Math.max(TINIEST, least)
}

/** Where the scroller is once the board has become `by` times as large around a spot of
 * the view, with the board under that where it was. */
export const grownAt = (
  at: Point,
  by: number,
  spot: Point,
  ways: [Way, Way],
): Point => {
  const grown = (i: 0 | 1) => {
    const { from } = ways[i]
    return from + by * (spot[i] + at[i] - from) - spot[i]
  }
  return [grown(0), grown(1)]
}
