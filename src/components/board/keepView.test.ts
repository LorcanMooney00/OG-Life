import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Area } from './areas'
import { keepView } from './keepView'

/** How wide a column is on that screen, and how far it is from one to the next. */
const NOTES: Record<number, number> = { 393: 293, 852: 380 }
const APART = 30
/** So much of the view is past each edge of the screen. */
const MORE = 100
const UPRIGHT = [393, 852]
const SIDEWAYS = [852, 393]

let screen: number[]
let names: Area[]
/** Lays everything out anew, as when the phone is turned or something comes. */
let layOut: () => void
vi.mock('./areas', () => ({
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
vi.mock('./hands', () => ({ watchHands: () => ({ mood: () => 'calm' }) }))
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
  move(83, 140)
  turn(SIDEWAYS)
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
