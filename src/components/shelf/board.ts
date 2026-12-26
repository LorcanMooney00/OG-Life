import { createContext, useContext } from 'react'
import { animateBooks } from '../../lib/bookAnimation'
import { readyLibrary } from '../../scene/library'
import { boardIn } from '../board/boardIn'

/** From the shelf to the board beside it, which is open already. */
const Turn = createContext(() => {})
export const TurnProvider = Turn.Provider
export const useTurn = () => useContext(Turn)

/** The board, if it is open and the reader can turn from it to the shelf. */
export function boardBeside(shelf: Element) {
  const stage = shelf.closest<HTMLElement>('[data-board]')
  return stage && animateBooks() && readyLibrary() ? boardIn(stage) : null
}
