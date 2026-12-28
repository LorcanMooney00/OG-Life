import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { volumes } from '../lib/notebooks'
import { STRAIGHT_AHEAD, eyeAt } from './eyes'
import { Gaze, type Way } from './gaze'
import type { Pictures } from './pictures'
import type { Item } from './item'
import type { Light } from './stage'
import type { Renderer } from './renderer'
import { Shelf } from './shelf'
import { drawNothing } from './things/drawNothing'

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 20) })
  drawNothing()
  Object.assign(document, { documentElement: { dataset: {} } })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

type Off = Gaze['off']
/** The same ones each time, as only what differs may tell one view from another. */
const STRAIGHT: Off = [0, 0]
const BOOKS: Way = [0, 0]

const PHONE = [393, 852]
const LAPTOP = [1470, 830]

/** A shelf without any graphics, and what comes to the screen of it. */
function shelfOn([width, height]: number[]) {
  let shown: unknown
  const screen = (width: number, height: number) => ({
    ...{ width, height, eye: eyeAt(width, height) },
  })
  const renderer = {
    ...{ ...STRAIGHT_AHEAD, ...screen(width, height) },
    ...{ arrange() {}, drop() {}, solid() {}, picture: () => ({}) },
    saved: (name: string) => name,
    draw(items: Item[], _: unknown, light: Light, room: unknown) {
      // The snow goes on by itself, wherever the reader has been.
      const all = items.map((item) => ({ ...item, weather: !!item.weather }))
      shown = structuredClone([all, light, room])
    },
  } as unknown as Renderer
  const pictures = {
    ...{ wood: {}, grain: {}, card: {}, tones: {}, dress() {} },
    look: { covers: [...volumes, {}].map(() => ({ cloth: '#123456' })) },
    album: { spine: () => ({}), cover: () => ({}), photo: () => ({}) },
    spineOf: () => ({}),
  } as unknown as Pictures
  const gaze = new Gaze()
  const shelf = new Shelf(renderer, pictures, gaze)
  const build = () => {
    shelf.build()
    while (shelf.prepare());
  }
  build()
  return {
    ...{ gaze, shelf },
    /** What one sees of it from there. */
    from(way: Way, size = 1, off = STRAIGHT) {
      gaze.hold({ at: way, off, size })
      shelf.paint(1)
      return shown
    },
    turnRound() {
      Object.assign(renderer, screen(height, width))
      build()
    },
  }
}

const VIEWS: [Way, size?: number, off?: Off][] = [
  [BOOKS],
  [BOOKS, 2],
  [BOOKS, 2, [40, -300]],
  [BOOKS, 0.22],
  [BOOKS, 0.22, [500, 0]],
  [[1, 1]],
  [[0, 2]],
  [[0, 1], 0.3],
]

it.each([
  ['a phone', PHONE],
  ['a laptop', LAPTOP],
])('looks the same from anywhere on %s, wherever one was before', (_, size) => {
  const one = shelfOn(size)
  const all = VIEWS.map((view) => shelfOn(size).from(...view))
  // There and back, as whatever it remembers of one place is no good for another.
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0, 3, 0, 5, 1])
    expect(one.from(...VIEWS[i])).toEqual(all[i])
})

it('looks like on any other screen once a phone is turned round', () => {
  const [height, width] = PHONE
  for (const view of VIEWS) {
    const turned = shelfOn(PHONE)
    turned.from(...view)
    turned.turnRound()
    expect(turned.from(...view)).toEqual(shelfOn([width, height]).from(...view))
  }
})
