import { afterEach, beforeEach, expect, it, vi } from 'vitest'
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
    ...{ canvas, width: was[0], height: was[1], hold() {} },
    resize(width: number, height: number) {
      Object.assign(renderer, { width, height })
    },
  }
  const shelf = {
    ...{ wall: { place: 'books', refresh: () => false }, things: {} },
    ...{ room: was[1] ? {} : null, build: () => void (shelf.room = {}) },
    paint: vi.fn(),
  }
  const drawing = new Drawing(
    renderer as unknown as Renderer,
    shelf as unknown as Shelf,
    { stop() {} } as Snowfall,
  )
  drawing.placed = vi.fn()
  return { drawing, host, paint: shelf.paint }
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
