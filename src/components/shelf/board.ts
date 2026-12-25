import { createContext, useContext } from 'react'
import { animateBooks } from '../../lib/bookAnimation'
import { readyLibrary } from '../../scene/library'

/** From the shelf up to the board over it, which is open already. */
const LookUp = createContext(() => {})
export const LookUpProvider = LookUp.Provider
export const useLookUp = () => useContext(LookUp)

/** The board, if it is open and the reader can look down from it to the shelf. */
export const boardOver = (shelf: Element) =>
  animateBooks() && readyLibrary()
    ? shelf.closest<HTMLElement>('[data-board] > .bound-volume')
    : null
