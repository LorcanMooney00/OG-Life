/**
 * Measures something on the board as if the reader looked straight at it. In the corner of the
 * room, or on the way to the shelves, its writing lies on the wall at an angle. Nobody sees it
 * without that, as nothing is painted before it is put back.
 */
export function asLaid<T>(board: HTMLElement, measure: () => T): T {
  const { transform } = board.style
  if (!transform) return measure()
  board.style.transform = ''
  try {
    return measure()
  } finally {
    board.style.transform = transform
  }
}
