import type { Hand } from '../../lib/notebooks'

/** What each hand is written in on the board, see `letters.css`. */
const LETTERS: Record<Hand, string[]> = {
  everyday: ['Board Everyday', 'Board Print'],
  printed: ['Board Printed'],
  flowing: ['Board Flowing', 'Board Print'],
  typed: ['Board Typed', 'Board Typed Print'],
}

/**
 * Asks for them before the page asks for any others. On a slow line that is the order in
 * which they come, and the reader looks at the board first.
 */
export function askForLetters(hand: Hand) {
  for (const family of LETTERS[hand])
    for (const weight of [400, 700])
      void document.fonts.load(`${weight} 20px "${family}"`)
}
