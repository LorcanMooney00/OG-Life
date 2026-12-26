/** Moves the board down to what the keyboard goes to, if that is over its edge. */
export function showFocused(board: HTMLElement, el: Element) {
  const column = el.closest<HTMLElement>('dialog, .board-column')
  // A finger or a mouse is already where it wants to be.
  if (!column?.matches('.board-column') || !el.matches(':focus-visible')) return
  const top = (of: Element) => of.getBoundingClientRect().top
  const clear = parseFloat(getComputedStyle(board).scrollPaddingTop)
  const under = top(board) + clear - top(el)
  if (under <= 0) return
  board.scrollTop -= under
}
