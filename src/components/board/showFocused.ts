/** Moves the board to what the keyboard goes to, if not all of that is in sight. */
export function showFocused(el: Element) {
  const column = el.closest<HTMLElement>('dialog, .board-column')
  // A finger or a mouse is already where it wants to be.
  if (!column?.matches('.board-column') || !el.matches(':focus-visible')) return
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
