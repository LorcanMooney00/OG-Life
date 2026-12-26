import type { Mover } from './mover'
import type { Point } from './rest'

/** What moves the board, and what makes a place that is a few pixels beside a column
 * straight. There is only one board. */
let mover: Mover | undefined
let straight = (x: number) => x
let follows = () => {}
export function setMover(now?: Mover, straighten = straight) {
  mover = now
  straight = straighten
  if (mover) mover.onShow = () => follows()
}

/** Tells of each picture in which the board was moved, until that is called. */
export function followMover(moved: () => void) {
  follows = moved
  return () => {
    follows = () => {}
  }
}
/** How far the board is moved in this picture, and how large it is. */
export function placeOf({ scrollLeft, scrollTop }: HTMLElement) {
  const at: Point = [scrollLeft, scrollTop]
  if (!mover?.isMoving && mover?.scale === 1) return { at, scale: 1 }
  return { at: mover?.seen ?? at, scale: mover?.scale ?? 1 }
}

/** Moves the board gently to where `go` would bring it at once. */
export function glide(board: HTMLElement, go: () => void) {
  const placeOf = (): Point => [board.scrollLeft, board.scrollTop]
  if (!mover) return go()
  const [left, top] = placeOf()
  // What is looked for is measured as large as it is.
  board.style.transform = ''
  go()
  const to = placeOf()
  board.scrollTo({ left, top, behavior: 'instant' })
  mover.glide([straight(to[0]), to[1]])
}

/** Has the board stand still at once, as large as ever, and says how large it was. */
export const halt = () => mover?.halt() ?? 1
