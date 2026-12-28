import { expect, test, vi } from 'vitest'
import type { Pictures } from '../lib/bricks/pictures'
import type { Look } from '../lib/notebooks'
import type { BoardPage } from './boardPage'
import { Gaze } from './gaze'
import type { Picture } from './item'
import type { Renderer } from './renderer'
import { Library } from './scene'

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
    gaze: Gaze
    constructor(_: unknown, __: unknown, gaze: Gaze) {
      this.gaze = gaze
    }
    gallery = { show() {} }
    raised = [0, 0]
    wall = {
      isHung: false,
      place: 'books',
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
      go: vi.fn(),
      left: 0,
    }
    things = { weather: { isStill: false } }
  },
}))
vi.mock('./drawing', () => ({
  nothing: () => {},
  Drawing: class {
    arrival = { rest() {} }
    open = (stage: { hasSize: boolean }) => stage.hasSize
    arrange() {}
    mind() {}
    complete() {}
    paint() {}
    wake() {}
    stop() {}
    close() {}
  },
}))

function setUp(hasSize = true, gaze = new Gaze()) {
  const none = {} as unknown
  const library = new Library(
    ...([none as Look, none as Renderer] as const),
    ...([none as Picture, none as Picture, gaze] as const),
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
    shelf: { wall: { arrange: ReturnType<typeof vi.fn> } }
  }
  shelf.wall.arrange.mockClear()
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

const large = { at: [0, 0], off: [40, 0], size: 1.6 } as const
const small = { at: [0, 0], off: [40, 0], size: 0.3 } as const
const usual = { at: [0, 0], off: [0, 0], size: 1, isFree: false } as const
type How = Parameters<Library['showShelf']>[3]
/** Opens the shelf, and closes it again. */
const open = (library: Library, how: Partial<How>) => {
  const all = { animate: false, isAgain: false, page: null, ...how }
  const host = {} as HTMLElement
  library.showShelf(host, {} as Pictures, () => {}, all).stop()
}

test('a larger shelf is as it was left beside the board, and as usual anywhere else', () => {
  const gaze = new Gaze()
  const { library, page } = setUp(true, gaze)
  // A device that can't draw the board has none beside it, nor anything else around it.
  for (const [beside, left] of [
    [page, large],
    [null, usual],
  ] as const) {
    gaze.hold(large)
    open(library, { page: beside })
    expect(gaze).toMatchObject(left)
  }
})

test('a smaller shelf is as usual for whoever comes back to it, however little that was', () => {
  const gaze = new Gaze()
  const { library, page } = setUp(true, gaze)
  for (const size of [0.3, 0.8, 0.95]) {
    gaze.hold({ ...small, size })
    open(library, { page })
    expect(gaze).toMatchObject(usual)
  }
})

test('a shelf whose graphics were lost is back as the reader had it', () => {
  const gaze = new Gaze()
  const lost = { isAgain: true, isBack: true }
  gaze.hold(small)
  open(setUp(true, gaze).library, lost)
  expect(gaze).toMatchObject({ ...small, isFree: true })
  // That is one that was drawn, and not one that somebody opened in the meantime.
  open(setUp(true, gaze).library, { isAgain: true })
  expect(gaze).toMatchObject(usual)
  gaze.to([1, 2], { held: true })
  open(setUp(true, gaze).library, lost)
  expect(gaze).toMatchObject({ ...usual, at: [1, 2] })
})

test('a turn to the shelf is hurried once, however often somebody asks', () => {
  const { library } = setUp()
  const how = { animate: true, isAgain: false, page: null }
  const host = {} as HTMLElement
  const scene = library.showShelf(host, {} as Pictures, () => {}, how)
  expect(scene.hurry()).toBe(false)
  const { wall } = (library as unknown as { shelf: { wall: object } }).shelf
  const go = vi.fn()
  Object.assign(wall, { place: 'between', left: 1500, go })
  expect(scene.hurry()).toBe(true)
  Object.assign(wall, { left: 160 })
  expect(scene.hurry()).toBe(true)
  expect(go).toHaveBeenCalledOnce()
  scene.stop()
})
