import { createContext, useContext } from 'react'
import { turnsToBoard } from '../../lib/turnsToBoard'
import { readyLibrary } from '../../scene/library'

/** From the shelf to the board beside it, which is open already. */
const Turn = createContext(() => {})
export const TurnProvider = Turn.Provider
export const useTurn = () => useContext(Turn)

/** The board, if it is open and the reader can turn from it to the shelf. */
export const boardBeside = (shelf: Element) =>
  turnsToBoard() && readyLibrary()
    ? shelf.closest<HTMLElement>('[data-board] > .bound-volume')
    : null
