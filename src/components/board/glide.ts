import type { Mover } from './mover'
import type { Point } from './rest'

/** The one that moves the board. There is only one board. */
let mover: Mover | undefined
export const setMover = (now?: Mover) => (mover = now)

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
  mover.glide(to)
}

/** Has the board stand still at once, as large as ever, and says how large it was. */
export const halt = () => mover?.halt() ?? 1
