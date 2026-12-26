import { animateBooks } from './bookAnimation'

/** An iPhone or an iPad, where every browser is Safari's. Either may call itself a Mac,
 * but no Mac can be touched. */
export const isAppleTouch = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/**
 * Whether the reader turns between the bookcase and the board. The turn takes up 2 GB for
 * a moment and iOS ends a page at about 1.5, so until it is lighter the two only take each
 * other's place there, and nothing of the bookcase is made before somebody opens it.
 */
export const turnsToBoard = () => !isAppleTouch() && animateBooks()
