import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { followMover } from './glide'
import type { Mover } from './mover'
import type { Point } from '../../lib/hands/rest'
import { sharpen, staysStill, toDot } from './sharpen'

vi.mock('./glide', () => ({ followMover: vi.fn(() => () => {}) }))

/** Where the wall begins on the screen, how far in the board is, and how many dots of the
 * screen there are to a pixel. */
const WALL: Point = [-300, 40]
const ON: Point = [158.25, 171.4]
const DOTS = 2
/** How much larger or smaller the scene shows the board on the way to the bookcase. */
let walked = 1
let mover: { zoom: number; isMoving: boolean; onRest: () => void }

const movedBy = (transform: string) => {
  const [x, y, by] = transform.match(/-?[\d.]+(e-\d+)?/g)?.map(Number) ?? []
  return { by: [x ?? 0, y ?? 0], scale: by ?? 1 }
}
const boxAt = ([left, top]: number[], [width, height]: number[]) => ({
  ...{ left, top, width, height, right: left + width, bottom: top + height },
})
/** What browsers make of a place on the board: where that is on the screen. */
const seen = (at: number[]) =>
  at.map((n, i) => WALL[i] + mover.zoom * walked * (ON[i] + n))

/** An area of the board that is a layer, and all that is written in it, 4 and 7 pixels
 * from its corner. */
class Area {
  inside: Point = [4, 7]
  style = { transform: '' }
  dataset: Record<string, string> = {}
  at: Point
  size: Point = [200, 500]
  firstElementChild = {
    style: { transform: '', transformOrigin: '' },
    offsetWidth: 192,
    getBoundingClientRect: () => this.written(),
  }
  constructor(at: Point) {
    this.at = at
  }
  getBoundingClientRect() {
    const { by } = movedBy(this.style.transform)
    return boxAt(seen(by.map((n, i) => n + this.at[i])), this.size)
  }
  /** Where one sees its writing, and how large, by both of the transforms. */
  written() {
    const { left, top } = this.getBoundingClientRect()
    const { transform, transformOrigin } = this.firstElementChild.style
    const large = Number(/scale\((.*)\)/.exec(transform)?.[1] ?? 1)
    const [x = 0, y = 0] = transformOrigin.match(/-?[\d.]+/g)?.map(Number) ?? []
    const around = [x, y]
    const smaller = movedBy(this.style.transform).scale * mover.zoom * walked
    const from = [left, top].map((n, i) => {
      const corner = around[i] + large * (0 - around[i])
      return n + smaller * (this.inside[i] + corner)
    })
    return boxAt(
      from,
      this.size.map((n) => n * large * smaller),
    )
  }
  /** How many dots its writing is from where it belongs, wherever it is painted. */
  get off() {
    const { left, top } = this.written()
    const belongs = seen(this.at.map((n, i) => n + this.inside[i]))
    const [x, y] = [left - belongs[0], top - belongs[1]]
    return Math.max(Math.abs(x), Math.abs(y)) * DOTS
  }
  /** How many times as large as usual it is painted. */
  get painted() {
    const { transform } = this.firstElementChild.style
    return Number(/scale\((.*)\)/.exec(transform)?.[1] ?? 1)
  }
  get isAsUsual() {
    const { style, dataset, firstElementChild: writing } = this
    const said = [style, writing.style].flatMap((all) => Object.values(all))
    return !said.some(Boolean) && !Object.keys(dataset).length
  }
}

/** The one on the left is off the screen, and the last one isn't there on a phone. */
let areas: Area[]
let watch: () => void
let isAway = false
const stopWatching = vi.fn()

const start = () => {
  const parts: Record<string, object> = {
    '.board-room': { getBoundingClientRect: () => boxAt(WALL, [0, 0]) },
    '.whiteboard': {
      offsetWidth: 1200,
      style: { transform: '' },
      getBoundingClientRect: () =>
        boxAt(seen([0, 0]), [1200 * mover.zoom * walked, 0]),
    },
  }
  const view = {
    querySelector: (name: string) => parts[name],
    querySelectorAll: () => areas,
    closest: (what: string) => (what === '.book-stage' || isAway ? {} : null),
  }
  return sharpen(view as unknown as HTMLElement, mover as unknown as Mover)
}
/** The reader has it that large now, and lets it be. */
const restAt = (zoom: number) => {
  mover.zoom = zoom
  mover.onRest()
}
/** It is that large by now, and still moves. */
const moveTo = (zoom: number) => {
  mover.zoom = zoom
  vi.mocked(followMover).mock.lastCall![0]()
}
/** The scene has it so many times as large as in front of it. */
const walkTo = (large: number, away = true) => {
  walked = large
  isAway = away
  watch()
}
const inSafari = () => vi.stubGlobal('CSS', { supports: () => true })
const painted = () => areas.map((area) => area.painted)

beforeEach(() => {
  walked = 1
  isAway = false
  mover = { zoom: 1, isMoving: false, onRest: () => {} }
  areas = [
    ...[new Area([-400, 12.3]), new Area([140.6, 12.3])],
    ...[new Area([361.1, 12.3]), new Area([0, 0])],
  ]
  areas[3].firstElementChild.offsetWidth = 0
  const screen = { innerWidth: 800, innerHeight: 700, devicePixelRatio: DOTS }
  for (const [name, is] of Object.entries(screen)) vi.stubGlobal(name, is)
  vi.stubGlobal('CSS', { supports: () => false })
  vi.stubGlobal(
    'MutationObserver',
    class {
      observe = () => {}
      disconnect = stopWatching
      constructor(changed: () => void) {
        watch = changed
      }
    },
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('a layer', () => {
  it('is moved to the nearest dot of the screen, whatever the size', () => {
    for (const dots of [1, 2, 2.625, 3])
      for (const zoom of [0.22, 0.5, 0.87, 1.3, 2]) {
        const by = toDot([158.3, 471.1], zoom, dots) * zoom * dots
        const all = Math.round(158.3 * dots) + Math.round(471.1 * dots)
        expect(Math.abs(by)).toBeLessThanOrEqual(0.5)
        expect(Math.abs((zoom * all + by) % 1)).toBeCloseTo(0, 6)
      }
  })
  it('has nothing to move for at the usual size', () => {
    expect(toDot([158.3, 471.1], 1, 3)).toBe(0)
  })
  it('goes by the browser if the board would hang between two dots', () => {
    // It is 316.5 dots in: Chrome puts it at 317, and Safari at 316.
    expect(toDot([158.25, 0], 1.5, 2) * 3).toBeCloseTo(476 - 475.5, 6)
    expect(toDot([158.25, 0], 1.5, 2, true)).toBe(0)
  })
})

describe('the writing', () => {
  it('is left alone at its usual size', () => {
    start()
    restAt(1)
    moveTo(1.01)
    moveTo(1)
    walkTo(0.3)
    walkTo(1, false)
    expect(areas.every((area) => area.isAsUsual)).toBe(true)
  })
  it('is painted as large as the reader has it, and stays where it is', () => {
    start()
    for (const zoom of [2, 1.37, 0.8, 0.3]) {
      mover.zoom = zoom
      const were = areas.map((area) => area.written())
      restAt(zoom)
      expect(painted()).toEqual([zoom, zoom, zoom, 1])
      expect(areas[1].dataset.painted).toBe(zoom > 1 ? 'larger' : 'smaller')
      areas.forEach((area, i) => {
        const [is, was] = [area.written(), were[i]]
        expect(is.width).toBeCloseTo(was.width, 6)
        // It may have to go to the next dot, but none was moved before that.
        expect(Math.abs(is.left - was.left) * DOTS).toBeLessThanOrEqual(1)
        expect(Math.abs(is.top - was.top) * DOTS).toBeLessThanOrEqual(1)
      })
    }
    expect(areas[3].isAsUsual).toBe(true)
  })
  it('is there already when the page opens on a board of another size', () => {
    mover.zoom = 1.5
    start()
    expect(painted()).toEqual([1.5, 1.5, 1.5, 1])
  })
  it('stays as it is however often the board comes to rest like that', () => {
    start()
    restAt(1.37)
    const says = () => JSON.stringify(areas.map(({ style }) => style))
    const once = says()
    restAt(1.37)
    restAt(1.37)
    expect(says()).toBe(once)
  })
  it('is still where it belongs once there is another column beside it', () => {
    start()
    for (const zoom of [0.3, 0.7, 1.3, 2]) {
      areas[1].inside = [4, 7]
      restAt(zoom)
      // The layer begins further out then, and what is written in it further in.
      areas[1].inside = [28, 21]
      mover.onRest()
      expect(areas[1].off).toBeLessThanOrEqual(1)
      // Once it was a little further away each time, until it was off the screen.
      for (let i = 0; i < 9; i++) mover.onRest()
      expect(areas[1].off).toBeLessThanOrEqual(1)
    }
  })
  it('is still where it belongs if that has changed with its size', () => {
    start()
    restAt(2)
    moveTo(1.4)
    areas[1].inside = [28, 21]
    areas[2].inside = [28, 21]
    restAt(0.5)
    for (const area of areas.slice(0, 3))
      expect(area.off).toBeLessThanOrEqual(1)
  })
  it('is painted when something else has come on the board, too', () => {
    start()
    restAt(2)
    areas[3].firstElementChild.offsetWidth = 192
    mover.onRest()
    expect(painted()).toEqual([2, 2, 2, 2])
  })
  it('waits for the board to be at rest', () => {
    start()
    mover.isMoving = true
    restAt(2)
    expect(painted()).toEqual([1, 1, 1, 1])
  })
  it('is as usual at once on a board of its usual size', () => {
    start()
    restAt(2)
    restAt(1)
    expect(areas.every((area) => area.isAsUsual)).toBe(true)
  })
})

describe('while the board moves, the writing', () => {
  it('stays painted as it is on a board that only gets larger', () => {
    start()
    restAt(1.2)
    moveTo(2)
    expect(painted()).toEqual([1.2, 1.2, 1.2, 1])
  })
  it('is as usual again, one after the other, when it is seen much smaller', () => {
    start()
    restAt(2)
    moveTo(0.99)
    expect(painted()).toEqual([1, 1, 2, 1])
    moveTo(0.98)
    expect(painted()).toEqual([1, 1, 1, 1])
  })
  it('is as usual again when it is seen much larger', () => {
    start()
    restAt(0.3)
    moveTo(0.4)
    expect(painted()).toEqual([0.3, 0.3, 0.3, 1])
    for (const zoom of [0.43, 0.44, 0.45]) moveTo(zoom)
    expect(painted()).toEqual([1, 1, 1, 1])
  })
  it('waits for that in Chrome while the board is larger than usual', () => {
    // It would be painted as large as that for good, also when the board is not.
    start()
    restAt(2)
    moveTo(1.01)
    expect(painted()).toEqual([2, 2, 2, 1])
    restAt(0.8)
    moveTo(1.2)
    expect(painted()).toEqual([0.8, 0.8, 0.8, 1])
  })
  it('does not in Safari, and is not kept that large out of sight', () => {
    inSafari()
    start()
    restAt(2)
    moveTo(1.9)
    expect(painted()).toEqual([1, 2, 2, 1])
    moveTo(1.4)
    expect(painted()).toEqual([1, 1, 2, 1])
    moveTo(1.39)
    expect(painted()).toEqual([1, 1, 1, 1])
  })
  it('is painted at the new size if the board is at rest before that', () => {
    start()
    restAt(2)
    moveTo(0.9)
    restAt(0.9)
    moveTo(0.89)
    expect(painted()).toEqual([0.9, 0.9, 0.9, 1])
  })
})

describe('on the way to the bookcase, the writing', () => {
  it('is never painted at the size that the reader has in front of it', () => {
    start()
    isAway = true
    restAt(2)
    expect(painted()).toEqual([1, 1, 1, 1])
  })
  it('is as usual when it gets closer, and as it was once they are back', () => {
    start()
    restAt(0.3)
    walkTo(1)
    walkTo(1.3)
    expect(painted()).toEqual([0.3, 0.3, 0.3, 1])
    for (const large of [2.8, 2.9, 3]) walkTo(large)
    expect(painted()).toEqual([1, 1, 1, 1])
    walkTo(1, false)
    expect(painted()).toEqual([0.3, 0.3, 0.3, 1])
  })
  it('is as usual from far away', () => {
    start()
    restAt(2)
    walkTo(0.9)
    expect(painted()).toEqual([2, 2, 2, 1])
    walkTo(0.4)
    walkTo(0.3)
    expect(painted()).toEqual([1, 1, 1, 1])
  })
})

it('has nothing to do any more once the page is closed', () => {
  const leave = vi.fn()
  vi.mocked(followMover).mockReturnValueOnce(leave)
  start()()
  expect(leave).toHaveBeenCalledOnce()
  expect(stopWatching).toHaveBeenCalledOnce()
})

it('has all of it stand still in Safari while it is painted otherwise', () => {
  const page = (isPainted: boolean) =>
    ({ querySelector: () => (isPainted ? {} : null) }) as unknown as Element
  expect(staysStill(page(true))).toBe(false)
  inSafari()
  expect(staysStill(page(true))).toBe(true)
  expect(staysStill(page(false))).toBe(false)
})
