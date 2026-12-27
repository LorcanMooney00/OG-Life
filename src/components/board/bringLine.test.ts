import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bringLine, largeFor } from './bringLine'
import { placed, waysOf } from './hanging'
import type { Mover } from './mover'
import type { Point } from '../../lib/hands/rest'

/** There are 100 pixels of the view past each edge of the screen, which is 800 wide. */
const SCREEN = { clientWidth: 800, clientHeight: 700 }
const MIDDLE: Point = [400, 350]
/** What of the view is free for a line, and how high the choices under it are. */
const FREE = { left: 116, top: 150, right: 116, bottom: 180, choices: 50 }

type Box = { x: number; y: number; width: number; height: number }

/** The board, and where one sees what is on it at that size. */
class View {
  offsetLeft = -100
  offsetTop = -100
  clientWidth = 1000
  clientHeight = 900
  scrollLeft = 2400
  scrollTop = 1800
  zoom = 1
  scale = 1
  parentElement = {
    ...SCREEN,
    getBoundingClientRect: () => rect([0, 0], [800, 700]),
  }
  parts: Record<string, object> = {
    '.board-room': {
      ...{ offsetLeft: 2000, offsetWidth: 2500 },
      ...{ offsetTop: 1500, offsetHeight: 1200 },
    },
    '.whiteboard': {
      style: { transform: '' },
      ...{ offsetLeft: 150, offsetWidth: 2200 },
      ...{ offsetTop: 170, offsetHeight: 900 },
    },
  }
  querySelector = (name: string) => this.parts[name]
  /** The reader has stepped back from the middle of the screen. */
  private back = (at: number, i: 0 | 1) =>
    MIDDLE[i] + this.scale * (at - MIDDLE[i])
  getBoundingClientRect = () =>
    rect(
      [this.back(-100, 0), this.back(-100, 1)],
      [this.scale * 1000, this.scale * 900],
    )
  seen({ x, y, width, height }: Box) {
    const hung: unknown = [this, ...Object.values(this.parts)]
    const ways = waysOf(...(hung as Hung))
    const large = this.zoom * this.scale
    const left = placed(x, this.zoom, ways[0]) - this.scrollLeft - 100
    const top = placed(y, this.zoom, ways[1]) - this.scrollTop - 100
    return rect(
      [this.back(left, 0), this.back(top, 1)],
      [large * width, large * height],
    )
  }
}
type Hung = Parameters<typeof waysOf>
const rect = ([left, top]: Point, [width, height]: Point) => ({
  ...{ left, top, width, height, right: left + width, bottom: top + height },
})

let view: View
/** What the mover is told to do is done at once here. */
const go = (to: Point, size: number) => {
  ;[view.scrollLeft, view.scrollTop] = to
  Object.assign(view, { zoom: size, scale: 1 })
}
const goTo = vi.fn(go)
const goToPen = vi.fn(go)
const scrollIntoView = vi.fn()

/** A line of the board, with the box before it and the button at its end if it is one to
 * write on. */
const lineAt = (all: Box, isWritten = true) => {
  const field = { ...all, x: all.x + 30, width: all.width - 80 }
  const seen = (box: Box) => ({ getBoundingClientRect: () => view.seen(box) })
  return {
    ...seen(isWritten ? field : all),
    matches: () => isWritten,
    closest: (what: string) => (what === '.board' ? view : seen(all)),
    scrollIntoView,
  } as unknown as Element
}
/** Brings it into sight on a board that is so large, and says where it was and is. */
const bring = (zoom: number, all: Box, isWritten = true) => {
  view.zoom = zoom
  const middle = () => {
    const { top, bottom } = view.seen(all)
    return (top + bottom) / 2
  }
  const was = middle()
  const { scale } = view
  bringLine(lineAt(all, isWritten), {
    ...{ zoom, scale, goal: zoom, isSmall: zoom < 0.6, goTo, goToPen },
  } as unknown as Mover)
  const { left, right } = view.seen(all)
  return { was, is: middle(), left, right, zoom: view.zoom }
}

beforeEach(() => {
  view = new View()
  vi.clearAllMocks()
  vi.stubGlobal('getComputedStyle', () => ({
    scrollPaddingLeft: FREE.left + 'px',
    scrollPaddingTop: FREE.top + 'px',
    scrollPaddingRight: FREE.right + 'px',
    scrollPaddingBottom: FREE.bottom + 'px',
    getPropertyValue: () => FREE.choices + 'px',
  }))
})
afterEach(() => vi.unstubAllGlobals())

it('is as large as a line has room for, but no larger than it was, nor small', () => {
  expect(largeFor(600, 768, 2)).toBe(1.28)
  expect(largeFor(300, 768, 2)).toBe(2)
  expect(largeFor(900, 768, 2)).toBe(1)
  expect(largeFor(900, 768, 0.7)).toBe(0.7)
})

describe('a line that gets the pen', () => {
  const wide = { x: 2500, y: 1800, width: 600, height: 24 }
  it('is all in sight on a large board, and as high up as it was', () => {
    view.scrollLeft = 3200
    view.scrollTop = 1700
    const { was, is, left, right, zoom } = bring(2, wide)
    expect(zoom).toBe(1.28)
    expect(goToPen).toHaveBeenCalledOnce()
    expect(left).toBeCloseTo(16, 0)
    expect(right).toBeCloseTo(784, 0)
    expect(was).toBeGreaterThan(200)
    expect(Math.abs(is - was)).toBeLessThanOrEqual(0.5)
  })
  it('leaves the board as large as it is if there is room for all of the line', () => {
    view.scrollLeft = 2900
    const { zoom, left, right } = bring(1.2, wide)
    expect(zoom).toBe(1.2)
    expect(left).toBeGreaterThanOrEqual(15.5)
    expect(right).toBeLessThanOrEqual(784.5)
  })
  it('has room under it for the choices, as large as they are there', () => {
    const narrow = { ...wide, width: 300, y: 1980 }
    view.scrollTop = 1500
    const { was, is, zoom } = bring(1.5, narrow)
    expect(zoom).toBe(1.5)
    expect(was).toBeGreaterThan(is)
    // The view ends 100 pixels below the screen.
    const free = 800 - FREE.bottom - 0.5 * FREE.choices
    expect(is + (1.5 * 24) / 2).toBeCloseTo(free, 0)
  })
  it('is walked up to from far away, until the board has its usual size', () => {
    view.scrollTop = 1300
    const { was, is, left, zoom } = bring(0.3, wide)
    expect(zoom).toBe(1)
    expect(left).toBeGreaterThanOrEqual(15.5)
    expect(Math.abs(is - was)).toBeLessThanOrEqual(0.5)
  })
  it('stays where one sees it when the reader has stepped back', () => {
    view.scale = 0.9
    view.scrollLeft = 3200
    view.scrollTop = 1700
    const { was, is, left } = bring(2, wide)
    expect(left).toBeCloseTo(16, 0)
    expect(Math.abs(is - was)).toBeLessThanOrEqual(0.5)
  })
  it('comes to lie on whole pixels, or the writing would be blurred', () => {
    bring(1.37, { ...wide, x: 2511.3, y: 1807.7 })
    expect(goToPen.mock.lastCall![0].map((n) => n % 1)).toEqual([0, 0])
  })
  it('never takes the board further than a hand can', () => {
    const corner = { x: 2160, y: 1680, width: 700, height: 24 }
    view.scrollTop = 1200
    bring(2, corner)
    const [, top] = goToPen.mock.lastCall![0]
    // So far one can look on over the wall above the board.
    expect(top).toBeGreaterThanOrEqual(1500 - 91)
  })
})

it('leaves it to the browser on a board of its usual size, as ever', () => {
  bring(1, { x: 3200, y: 1800, width: 600, height: 24 })
  expect(scrollIntoView).toHaveBeenCalledWith({
    ...{ block: 'nearest', inline: 'nearest' },
  })
  expect(goToPen).not.toHaveBeenCalled()
})
it('only brings anything else into sight, and that at the usual size at least', () => {
  const link = { x: 2600, y: 1800, width: 600, height: 24 }
  expect(bring(1.1, link, false).zoom).toBe(1.1)
  const at = { block: 'nearest', inline: 'nearest' }
  expect(scrollIntoView).toHaveBeenLastCalledWith(at)
  // It is wider than the screen there, and is read from its beginning.
  expect(bring(2, link, false).zoom).toBe(2)
  expect(scrollIntoView).toHaveBeenLastCalledWith({ ...at, inline: 'start' })
  expect(bring(0.3, link, false).zoom).toBe(1)
  expect(goTo).toHaveBeenCalledOnce()
  expect(goToPen).not.toHaveBeenCalled()
})
