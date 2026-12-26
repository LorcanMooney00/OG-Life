import { createContext, useContext } from 'react'
import { boardIn } from '../board/boardIn'

/** From the shelf to the board beside it, which is open already. */
const Turn = createContext(() => {})
export const TurnProvider = Turn.Provider
export const useTurn = () => useContext(Turn)

/** The board, if that is what the reader turns from to the shelf. */
export function boardBeside(shelf: Element) {
  const stage = shelf.closest<HTMLElement>('[data-board]')
  return stage && boardIn(stage)
}
