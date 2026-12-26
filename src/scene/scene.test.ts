import { expect, test, vi } from 'vitest'
import type { Look } from '../lib/notebooks'
import type { Picture, Renderer } from './renderer'
import { Library } from './scene'
import type { BoardPage } from './wall'

// Nothing is drawn here. What does so has only got what a turn to the board needs.
vi.mock('./pictures', () => ({ Pictures: class {} }))
vi.mock('./snow/pane', () => ({ Pane: class {} }))
vi.mock('./snow/snowfall', () => ({ Snowfall: class {} }))
vi.mock('./shelf', () => ({
  Shelf: class {
    wall = {
      isHung: false,
      hang() {
        this.isHung = true
      },
      clear() {
        this.isHung = false
      },
      rest() {},
      go() {},
    }
  },
}))
vi.mock('./drawing', () => ({
  nothing: () => {},
  Drawing: class {
    open = () => true
    mind() {}
    complete() {}
    paint() {}
    wake() {}
    stop() {}
    close() {}
  },
}))

/** The reader turns from the shelf to the board. The page waits until that is `done`. */
function turn() {
  const none = {} as unknown
  const library = new Library(
    ...([none as Look, none as Renderer] as const),
    ...([none as Picture, none as Picture] as const),
  )
  const done = vi.fn()
  const page = { stage: {}, writing: {} } as BoardPage
  const how = { launch: false, again: true }
  return { library, done, stop: library.turnToBoard(page, how, done) }
}

test('a turn is over once the graphics are lost on the way', () => {
  const { library, done } = turn()
  expect(done).not.toHaveBeenCalled()
  library.leaveBoard()
  expect(done).toHaveBeenCalledOnce()
})

test('a turn that the reader has ended is not ended again', () => {
  const { library, done, stop } = turn()
  stop()
  library.leaveBoard()
  expect(done).toHaveBeenCalledOnce()
})
