import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Area } from './areas'
import { keepView } from './keepView'

/** How wide a column is on that screen, and how far it is from one to the next. */
const NOTES: Record<number, number> = { 393: 293, 852: 380, 1470: 290 }
const APART = 30
/** So much of the view is past each edge of the screen. */
const MORE = 100
const UPRIGHT = [393, 852]
const SIDEWAYS = [852, 393]
const LAPTOP = [1470, 830]

let screen: number[]
let names: Area[]
/** Lays everything out anew, as when the phone is turned or something comes. */
let layOut: () => void
/** Whether they have only come to it now, or are at it. */
let mood: string
vi.mock('./areas', () => ({
  PHONE: 681,
  Areas: class {
    arrange = () => false
    columns = () =>
      names.map((area, i) => {
        const left = 632 + i * (NOTES[screen[0]] + APART)
        const right = left + NOTES[screen[0]]
        const nth = names.slice(0, i).filter((name) => name === area).length
        return { area, nth, rows: [], left, right, top: 600, bottom: 900 }
      })
  },
}))
vi.mock('./hands', () => ({ watchHands: () => ({ mood: () => mood }) }))
vi.mock('./place', () => ({ drawnOf: () => ({ pens: {} }) }))

const mover = { zoom: 1, tell: () => {} }
/** The scroller, in which the board has 32 pixels around what is written on it. */
class View extends EventTarget {
  scrollLeft = 0
  scrollTop = 0
  get clientWidth() {
    return screen[0] + 2 * MORE
  }
  get clientHeight() {
    return screen[1] + 2 * MORE
  }
  get parentElement() {
    return { clientWidth: screen[0], clientHeight: screen[1] }
  }
  parts = {
    '.board-room': {
      ...{ offsetLeft: 500, offsetTop: 400, offsetHeight: 1600 },
      get offsetWidth() {
        return names.length * (NOTES[screen[0]] + APART) - APART + 264
      },
    },
    '.whiteboard': {
      ...{ offsetLeft: 100, offsetTop: 100, offsetHeight: 1400 },
      style: { setProperty: () => {} },
      get offsetWidth() {
        return names.length * (NOTES[screen[0]] + APART) - APART + 64
      },
    },
  } as Record<string, object>
  querySelector = (name: string) => this.parts[name] ?? {}
  closest = () => null
}
let view: View
const start = (zoom: number) => {
  mover.zoom = zoom
  view = new View()
  keepView(view as unknown as HTMLElement, mover)
}
/** The browser also tells of where the board was put for that. */
const turn = (to: number[]) => {
  screen = to
  layOut()
  view.dispatchEvent(new Event('scroll'))
}
/** A list gets another column or loses one, and the board is as much longer or shorter. */
const have = (...all: Area[]) => {
  names = all
  turn(screen)
}
/** The reader leaves it so much further, across and down. */
const move = (x: number, y = 0) => {
  view.scrollLeft += x
  view.scrollTop += y
  view.dispatchEvent(new Event('scroll'))
}
const place = () => [view.scrollLeft, view.scrollTop]
/** From where to where one sees that column on the screen. */
const seen = (area: Area) => {
  const note = NOTES[screen[0]]
  const at = 132 + names.indexOf(area) * (note + APART)
  const left = 500 + mover.zoom * at - view.scrollLeft - MORE
  return [left, left + mover.zoom * note].map(Math.round)
}

beforeEach(() => {
  screen = UPRIGHT
  mood = 'busy'
  names = ['soon', 'today', 'goals', 'shopping']
  vi.stubGlobal('requestAnimationFrame', () => 0)
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.stubGlobal(
    'MutationObserver',
    class {
      observe() {}
      takeRecords = () => []
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      constructor(told: () => void) {
        layOut = told
      }
    },
  )
})
afterEach(() => vi.unstubAllGlobals())

it.each([0.5, 0.7, 1, 1.5, 2])(
  'is where it was left, %f times as large, once a phone is turned back',
  (zoom) => {
    start(zoom)
    for (const way of [
      [83, 140],
      [-140, 25],
      [260, 90],
    ]) {
      move(way[0], way[1])
      const left = place()
      turn(SIDEWAYS)
      expect(place()).not.toEqual(left)
      turn(UPRIGHT)
      expect(place()).toEqual(left)
    }
  },
)
it('stays where it was moved to after the phone was turned', () => {
  start(1)
  const [, top] = place()
  move(83, 140)
  turn(SIDEWAYS)
  expect(place()[1]).toBe(top)
  move(-410)
  const [before] = seen('today')
  expect(before).toBe(236)
  turn(UPRIGHT)
  // As before a turn at the usual size: that column in front of the reader.
  expect(seen('today')).toEqual([50, 343])
})
it('shows all of a column on another screen, or else its beginning', () => {
  screen = SIDEWAYS
  start(2)
  expect(seen('goals')).toEqual([46, 806])
  move(30)
  turn(UPRIGHT)
  expect(seen('goals')).toEqual([16, 602])
})
it('has a column in front on another screen only as far as the board goes', () => {
  start(1)
  move(300)
  turn(SIDEWAYS)
  expect(seen('shopping')).toEqual([440, 820])
})
it('shows no more of the wall under the board than that screen has', () => {
  screen = SIDEWAYS
  start(0.7)
  move(0, 700)
  expect(place()[1]).toBe(1070)
  turn(UPRIGHT)
  expect(place()[1]).toBe(912)
  turn(SIDEWAYS)
  expect(place()[1]).toBe(1070)
})
it('goes on where the reader was further along, up to the end of a column', () => {
  screen = SIDEWAYS
  start(2)
  move(80)
  expect(seen('goals')[0]).toBe(-34)
  turn(UPRIGHT)
  expect(seen('goals')).toEqual([-176, 410])
  turn(SIDEWAYS)
  move(200)
  turn(UPRIGHT)
  expect(seen('goals')).toEqual([-209, 377])
})

const LESS: Area[] = ['today', 'goals', 'shopping']
const MORE_TO_BUY: Area[] = [...LESS, 'shopping']
it.each([0.6, 1, 1.5])(
  'stays there when a list gets another column or loses it, %f times as large',
  (zoom) => {
    screen = SIDEWAYS
    names = LESS
    start(zoom)
    move(zoom * 250)
    const left = seen('shopping')
    // They come at the end of the board, or before everything else.
    for (const more of [MORE_TO_BUY, ['soon', ...LESS]] as Area[][]) {
      have(...more)
      expect(seen('shopping')).toEqual(left)
      have(...LESS)
      expect(seen('shopping')).toEqual(left)
    }
  },
)
it('is where it was once a phone is turned back, though a list has grown', () => {
  names = LESS
  start(1)
  move(330)
  const left = seen('shopping')
  turn(SIDEWAYS)
  have(...MORE_TO_BUY)
  turn(UPRIGHT)
  expect(seen('shopping')).toEqual(left)
})
it('stays there even if the wall ends sooner without a column', () => {
  screen = SIDEWAYS
  start(1)
  move(-410)
  expect(seen('today')).toEqual([236, 616])
  have(...LESS)
  expect(seen('today')).toEqual([236, 616])
})
it('moves for a column that has gone until all of what is left is in sight', () => {
  names = MORE_TO_BUY
  start(0.5)
  // The second column of that list is in the middle, and the first one is cut off.
  move(323)
  expect(seen('shopping')).toEqual([-38, 108])
  have(...LESS)
  expect(seen('shopping')).toEqual([16, 163])
  have(...MORE_TO_BUY)
  move(-60)
  expect(seen('shopping')).toEqual([76, 223])
  move(-100)
  expect(seen('shopping')).toEqual([176, 323])
  // Nothing is left of a list, and Goals are in sight anyway.
  expect(seen('goals')).toEqual([15, 161])
  have('today', 'goals')
  expect(seen('goals')).toEqual([16, 163])
})
it('begins at the beginning of what is left if there is no room for all of that', () => {
  names = MORE_TO_BUY
  start(2)
  move(1300)
  expect(seen('shopping')[1]).toBeLessThan(0)
  have(...LESS)
  expect(seen('shopping')).toEqual([16, 602])
})

describe('where it starts', () => {
  const ALL: Area[] = ['soon', 'today', 'goals', 'shopping']
  beforeEach(() => {
    mood = 'opening'
    screen = LAPTOP
  })
  it('has all that is written in sight, if there is room for that', () => {
    start(1)
    expect(seen('soon')[0]).toBe(40)
    expect(seen('shopping')[1]).toBeLessThan(LAPTOP[0])
    // With as much on either side it is Goals that are in the middle.
    names = ['today', 'goals', 'shopping']
    start(1)
    const [left, right] = seen('goals')
    expect((left + right) / 2).toBeCloseTo(LAPTOP[0] / 2, 0)
  })
  it('has Goals in the middle if there is not, and no empty white beside the last list', () => {
    names = ['soon', 'soon', 'today', 'goals', 'shopping', 'shopping']
    start(1)
    const [left, right] = seen('goals')
    expect((left + right) / 2).toBeCloseTo(LAPTOP[0] / 2, 0)
    names = ['soon', 'soon', 'today', 'goals', 'shopping']
    start(1)
    // The board itself ends here a little beside that.
    expect(LAPTOP[0] - seen('shopping')[1]).toBeLessThanOrEqual(40)
    expect(seen('shopping')[1]).toBeLessThan(LAPTOP[0])
  })
  it('has them in sight as they come, until somebody does something there', () => {
    names = ['goals', 'shopping']
    start(1)
    have('today', 'goals', 'shopping')
    have(...ALL)
    expect(seen('soon')[0]).toBe(40)

    names = ['goals', 'shopping']
    start(1)
    mood = 'busy'
    const before = seen('goals')
    have(...ALL)
    expect(seen('goals')).toEqual(before)

    mood = 'opening'
    names = ['goals', 'shopping']
    start(1)
    move(30)
    const moved = seen('goals')
    have(...ALL)
    expect(seen('goals')).toEqual(moved)
  })
  it('has Goals before anything else on a phone', () => {
    screen = UPRIGHT
    start(1)
    expect(seen('goals')).toEqual([50, 343])
  })
})
