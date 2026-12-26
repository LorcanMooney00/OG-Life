/**
 * Moves the board down to what the keyboard goes to, if that is under the frame. The
 * browser stops short of it: a column that is held in sight beside a longer one
 * stands still at first, while the board already moves.
 */
export function showFocused(board: HTMLElement, el: Element) {
  const column = el.closest('dialog, .board-column')
  // A finger or a mouse is already where it wants to be.
  if (!column?.matches('.board-column') || !el.matches(':focus-visible')) return
  const top = (of: Element) => of.getBoundingClientRect().top
  const clear = parseFloat(getComputedStyle(board).scrollPaddingTop)
  const under = top(board) + clear - top(el)
  if (under <= 0) return
  const surface = column.parentElement!
  const start = parseFloat(getComputedStyle(surface).paddingTop)
  const held = top(column) - top(surface) - start
  board.scrollTop -= held + under
}
