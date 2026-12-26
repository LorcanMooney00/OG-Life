import { expect, test, vi } from 'vitest'
import type { Look } from '../lib/notebooks'
import type { Picture, Renderer } from './renderer'
import { Library } from './scene'
import type { BoardPage } from './wall'

// Nothing is drawn here. What does so has only got what a turn to the board needs.
vi.mock('../lib/heavy', () => ({ heavy: () => {} }))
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
      at: 0,
      rest(at: number) {
        this.at = at
      },
      go() {},
    }
    things = {}
  },
}))
vi.mock('./drawing', () => ({
  nothing: () => {},
  Drawing: class {
    open = (stage: { hasSize: boolean }) => stage.hasSize
    mind() {}
    complete() {}
    paint() {}
    wake() {}
    stop() {}
    close() {}
  },
}))

/** The reader turns from the shelf to the board. The page waits until that is `done`. */
function turn(hasSize = true) {
  const none = {} as unknown
  const library = new Library(
    ...([none as Look, none as Renderer] as const),
    ...([none as Picture, none as Picture] as const),
  )
  const done = vi.fn()
  const page = {
    ...{ stage: { hasSize }, writing: {} },
    follow: () => () => {},
  } as unknown as BoardPage
  const stop = library.turnToBoard(page, true, done)
  const { shelf } = library as unknown as { shelf: { wall: { at: number } } }
  return { library, done, stop, at: shelf.wall.at }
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

test('nobody waits for a turn in a page without a size, which has the board once it gets one', () => {
  const { done, at } = turn(false)
  expect(done).toHaveBeenCalledOnce()
  expect(at).toBe(1)
})
