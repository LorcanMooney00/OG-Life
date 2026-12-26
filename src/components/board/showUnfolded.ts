import { glide } from './glide'
import { heldBy } from './heldBy'

/** With so many in sight, anyone sees that the list is open. */
const FEW = 3

/**
 * Moves the board up until the first things of a list that was just unfolded are clear
 * of the tray, and never so far that its heading is out of sight.
 */
export function showUnfolded(section: HTMLElement, things: ArrayLike<Element>) {
  const board = section.closest<HTMLElement>('.board')!
  const view = board.getBoundingClientRect()
  const clear = getComputedStyle(board)
  const last = things[Math.min(FEW, things.length) - 1].getBoundingClientRect()
  const hidden =
    last.bottom - (view.bottom - parseFloat(clear.scrollPaddingBottom))
  const room =
    section.getBoundingClientRect().top -
    (view.top + parseFloat(clear.scrollPaddingTop))
  // A column that has become a long one is no longer held, and would jump.
  const held = heldBy(section.closest<HTMLElement>('.board-column')!)
  if (held > 0) board.scrollTop -= held
  const by = Math.min(hidden, room)
  if (by <= 0) return
  const top = board.scrollTop + by
  glide(board, (behavior) => board.scrollTo({ top, behavior }))
}
