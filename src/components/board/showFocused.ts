import { seenAs, showLine } from './glide'
import { makeRoom } from './overKeyboard'

/** Whether a line gets the pen from `givePen` right now, which shows it as well. */
let isGiven = false

/** Moves the board to what the keyboard goes to, if not all of that is in sight. */
export function showFocused(el: Element) {
  const column = el.closest<HTMLElement>('dialog, .board-column')
  if (!column?.matches('.board-column')) return
  makeRoom()
  // A finger or a mouse is already where it wants to be.
  if (!isGiven && el.matches(':focus-visible')) showLine(el)
}

/**
 * Gives the pen to a line that was asked for. Browsers show it all at once, and a board
 * that is larger or smaller than usual would jump there before it goes there by itself.
 * They can't be told not to, or phones leave the line behind their keyboard.
 */
export function givePen(line: HTMLInputElement) {
  const board = line.closest<HTMLElement>('.board')
  if (!board || seenAs(line) === 1) return line.focus()
  const { scrollLeft: left, scrollTop: top } = board
  isGiven = true
  line.focus()
  isGiven = false
  // Chrome has done it by now.
  board.scrollTo({ left, top, behavior: 'instant' })
  // Safari does it with the next picture, but not to where a script has put the pen.
  const { selectionStart, selectionEnd } = line
  getSelection()?.removeAllRanges()
  line.setSelectionRange(selectionStart, selectionEnd)
  showLine(line)
}
