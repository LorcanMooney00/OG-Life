import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Drawing } from './drawing'
import type { Renderer } from './renderer'
import type { Shelf } from './shelf'
import type { Snowfall } from './snow/snowfall'

let resized = () => {}
beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1)
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private tell: () => void
      constructor(tell: () => void) {
        this.tell = tell
      }
      observe = () => void (resized = this.tell)
      disconnect = () => void (resized = () => {})
    },
  )
})
afterEach(() => void vi.unstubAllGlobals())

/** A page that is as high as `size` says, and a room that was drawn as `was` before. */
function setUp(size: { width: number; height: number }, was = [0, 0]) {
  const canvas = { style: {}, remove() {}, parentElement: null as unknown }
  const host = {
    prepend: () => void (canvas.parentElement = host),
    getBoundingClientRect: () => size,
  } as unknown as HTMLElement
  const renderer = {
    ...{ canvas, width: was[0], height: was[1], hold: vi.fn(), pace() {} },
    isCoarse: false,
    resize(width: number, height: number) {
      Object.assign(renderer, { width, height })
    },
  }
  const shelf = {
    ...{ wall: { place: 'books', refresh: () => false }, things: {} },
    ...{ room: was[1] ? {} : null, build: () => void (shelf.room = {}) },
    paint: vi.fn(),
  }
  const snowfall = { start: vi.fn(() => true), stop() {}, close: vi.fn() }
  const drawing = new Drawing(
    renderer as unknown as Renderer,
    shelf as unknown as Shelf,
    snowfall as unknown as Snowfall,
  )
  drawing.placed = vi.fn()
  return { drawing, host, paint: shelf.paint, renderer, shelf, snowfall }
}

it.each([
  ['for the first time', [0, 0]],
  ['as large as it was the last time', [390, 844]],
])('draws what has no size at first once it has one, %s', (_, was) => {
  const size = { width: 390, height: 0 }
  const { drawing, host, paint } = setUp(size, was)
  expect(drawing.open(host)).toBe(false)
  drawing.arrange()
  drawing.paint()
  expect(drawing.placed).not.toHaveBeenCalled()
  expect(paint).not.toHaveBeenCalled()

  size.height = 844
  resized()
  expect(drawing.placed).toHaveBeenCalledOnce()
  expect(paint).toHaveBeenCalledOnce()
})

it('draws nothing in what was closed before it had a size', () => {
  const size = { width: 390, height: 0 }
  const { drawing, host, paint } = setUp(size)
  drawing.open(host)
  drawing.close()
  size.height = 844
  resized()
  drawing.arrange()
  drawing.paint()
  expect(paint).not.toHaveBeenCalled()
})

describe('for a reader who moves the board', () => {
  function stand() {
    const { drawing, host, renderer, shelf, snowfall } = setUp(
      { width: 390, height: 844 },
      [390, 844],
    )
    drawing.open(host)
    Object.assign(shelf.wall, { place: 'board', refresh: () => true })
    const { paint, wall } = shelf
    return { ...snowfall, drawing, paint, renderer, wall }
  }

  it('goes on by itself only for as long as the bookcase grows after it', () => {
    const next = vi.fn(() => 1)
    vi.stubGlobal('requestAnimationFrame', next)
    const { drawing, wall } = stand()
    drawing.follow()
    expect(next).not.toHaveBeenCalled()
    Object.assign(wall, { isGrowing: true })
    drawing.follow()
    expect(next).toHaveBeenCalledOnce()
  })

  it.each([false, true])(
    'has that grow at once if nothing may move: %s',
    (is) => {
      const { drawing, wall } = stand()
      const refresh = vi.fn(() => true)
      Object.assign(wall, { refresh })
      drawing.isStill = is
      drawing.follow()
      resized()
      expect(refresh.mock.calls).toEqual([[!is], [!is]])
    },
  )

  it('lets it snow for as long as the globe is in sight', () => {
    const { drawing, start, close } = stand()
    drawing.follow()
    expect(start).toHaveBeenCalledOnce()
    expect(close).not.toHaveBeenCalled()
    start.mockReturnValue(false)
    drawing.follow()
    expect(close).toHaveBeenCalledOnce()
  })

  it('makes a picture sharp again before that', () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', globalThis)
    const { drawing, paint, renderer, start } = stand()
    renderer.isCoarse = true
    drawing.follow()
    expect(start).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(renderer.hold.mock.calls).toEqual([[false], [true]])
    expect(paint).toHaveBeenCalledTimes(2)
    expect(start).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })
})
