import { flushSync } from 'react-dom'
import { animateBooks } from '../../lib/bookAnimation'
import { glide } from './glide'
import { heldBy } from './heldBy'

/** With so many in sight, anyone sees that the list is open. */
const FEW = 3

/**
 * Unfolds the list of a section or folds it up. After unfolding, its heading and the
 * first things are in sight, clear of the tray, and nothing has moved further than it
 * has to for that.
 */
export function showUnfolded(section: HTMLElement, change: () => void) {
  const board = section.closest<HTMLElement>('.board')!
  const column = section.closest<HTMLElement>('.board-column')!
  const top = (of: Element) => of.getBoundingClientRect().top
  // What still moves stops here. Chrome would end the next glide with this one.
  board.scrollTo({ top: board.scrollTop, behavior: 'instant' })
  for (const rising of column.getAnimations()) rising.cancel()
  const stood = top(column)
  const held = heldBy(column)
  flushSync(change)
  // `keepView` only hears of it later, and how far it is held depends on this.
  column.style.setProperty('--tall', column.offsetHeight + 'px')

  const things = section.querySelectorAll('.writing-line')
  if (!things.length) return
  const view = board.getBoundingClientRect()
  const clear = getComputedStyle(board)
  const roomOver = () =>
    top(section) - (view.top + parseFloat(clear.scrollPaddingTop))
  // A longer column is held further up. On a phone the board goes to where this one
  // stands by itself, so the heading stays. If others are in sight beside it, they
  // stay, as long as the heading still is in sight as well.
  const rose = stood - top(column)
  const isAlone = view.width < 2 * column.offsetWidth
  const rises = rose >= 1 && !isAlone && roomOver() >= 0
  if (rose >= 1 && !rises) board.scrollTop -= held

  const last = things[Math.min(FEW, things.length) - 1].getBoundingClientRect()
  const hidden =
    last.bottom - (view.bottom - parseFloat(clear.scrollPaddingBottom))
  // Further up it is held again, and only what is beside it would move.
  const free = top(column) - view.top - parseFloat(getComputedStyle(column).top)
  const by = Math.min(hidden, roomOver(), free)
  if (rises) rise(column, rose)
  if (by <= 0) return
  const to = board.scrollTop + by
  glide(board, () => board.scrollTo({ top: to, behavior: 'instant' }))
}

/** Shows how the column got there, and nothing is pressed that passes by. */
function rise(column: HTMLElement, by: number) {
  if (!animateBooks()) return
  column.animate(
    { translate: [`0 ${by}px`, '0 0'], pointerEvents: ['none', 'none'] },
    { duration: 260, easing: 'ease-out' },
  )
}
