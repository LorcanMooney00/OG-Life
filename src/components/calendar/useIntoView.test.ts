import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { showOnBoard } from './useIntoView'

const board = { scrollLeft: 0 }
/** The browser moves the board to it. */
const scrollIntoView = vi.fn(() => void (board.scrollLeft = 700))
const show = (left: number, width: number) =>
  showOnBoard(
    board as HTMLElement,
    {
      getBoundingClientRect: () => ({ left, width }),
      scrollIntoView,
    } as unknown as Element,
  )
beforeEach(() => {
  board.scrollLeft = 100
  scrollIntoView.mockClear()
  vi.stubGlobal('innerWidth', 390)
})
afterEach(() => vi.unstubAllGlobals())

it('has what was written in the middle of the screen, if it was out of sight', () => {
  show(420, 290)
  expect(scrollIntoView).toHaveBeenCalledWith(
    expect.objectContaining({ inline: 'center' }),
  )
  expect(board.scrollLeft).toBe(700)
})
it('has a line that is wider than the screen there from its beginning on', () => {
  show(-300, 580)
  expect(scrollIntoView).toHaveBeenCalledWith(
    expect.objectContaining({ inline: 'start' }),
  )
  expect(board.scrollLeft).toBe(700)
})
it('only moves what can be read already up or down', () => {
  show(80, 580)
  expect(board.scrollLeft).toBe(100)
})
