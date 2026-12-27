import { expect, test, vi } from 'vitest'
import type { Look } from '../lib/notebooks'
import type { Picture, Renderer } from './renderer'
import { Library } from './scene'
import type { BoardPage } from './wall'

// Nothing is drawn here. What does so has only got what a turn to the board needs.
vi.mock('../lib/heavy', () => ({ heavy: () => {} }))
vi.mock('./pictures', () => ({ Pictures: class {} }))
vi.mock('./snow/pane', () => ({ Pane: class {} }))
vi.mock('./snow/snowfall', () => ({
  Snowfall: class {
    close = vi.fn()
  },
}))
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
      arrange: vi.fn(),
      go() {},
    }
    things = { weather: { isStill: false } }
  },
}))
vi.mock('./drawing', () => ({
  nothing: () => {},
  Drawing: class {
    arrival = { rest() {} }
    open = (stage: { hasSize: boolean }) => stage.hasSize
    mind() {}
    complete() {}
    paint() {}
    wake() {}
    stop() {}
    close() {}
  },
}))

function setUp(hasSize = true) {
  const none = {} as unknown
  const library = new Library(
    ...([none as Look, none as Renderer] as const),
    ...([none as Picture, none as Picture] as const),
  )
  const page = {
    ...{ stage: { hasSize }, writing: {} },
    follow: () => () => {},
  } as unknown as BoardPage
  return { library, page }
}

/** The reader turns from the shelf to the board. The page waits until that is `done`. */
function turn(hasSize = true) {
  const { library, page } = setUp(hasSize)
  const done = vi.fn()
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
  const { shelf } = library as unknown as {
    shelf: { wall: { arrange: () => void } }
  }
  stop()
  // Something may have come on the board on the way.
  expect(shelf.wall.arrange).toHaveBeenCalledOnce()
  library.leaveBoard()
  expect(done).toHaveBeenCalledOnce()
})

test('nobody waits for a turn in a page without a size, which has the board once it gets one', () => {
  const { done, at } = turn(false)
  expect(done).toHaveBeenCalledOnce()
  expect(at).toBe(1)
})

test('it knows where the bookcase is once there is a room', () => {
  const { library } = setUp()
  expect(library.isOnBookcase([60, 400])).toBe(false)
  const { shelf } = library as unknown as { shelf: { wall: object } }
  const isOnBookcase = vi.fn(() => true)
  Object.assign(shelf, { room: {}, view: () => [1, 2, 3] })
  Object.assign(shelf.wall, { isOnBookcase })
  expect(library.isOnBookcase([60, 400])).toBe(true)
  expect(isOnBookcase).toHaveBeenCalledWith([1, 2, 3], [60, 400])
})

test('it snows for whoever only sees the board, unless they want nothing to move', () => {
  const { library, page } = setUp(false)
  const { drawing, shelf, snowfall } = library as unknown as {
    drawing: { isStill: boolean }
    shelf: { things: { weather: { isStill: boolean } } }
    snowfall: { close: () => void }
  }
  for (const animate of [false, true]) {
    library.stand(page, animate)
    expect(shelf.things.weather.isStill).toBe(!animate)
    expect(drawing.isStill).toBe(!animate)
    library.leaveBoard()
  }
  // Nobody sees the globe any more.
  expect(snowfall.close).toHaveBeenCalledTimes(2)
})
