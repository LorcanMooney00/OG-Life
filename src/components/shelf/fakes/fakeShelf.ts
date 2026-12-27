import { afterEach, beforeEach, vi } from 'vitest'
import { Gaze, type Motion, type Way } from '../../../scene/gaze'
import type { ShelfScene } from '../../../scene/library'
import {
  lookedAt,
  middleOf,
  nearestTo,
  offFrom,
  seenFrom,
  usualOf,
} from '../../../scene/view'
import type { View } from '../../../scene/walk'

/** A phone, and the bookcase on it. */
export const screen = { width: 393, height: 852, eye: 1960 }
export const shelves = {
  ...{ across: 340, back: 430, side: 414, tall: 280 },
  rows: [
    { y: -183, look: 0 },
    { y: -632, look: 203 },
    { y: -1114, look: 684 },
  ],
}
export const whole = { left: -730, right: 730, top: 727, foot: -1483 }

let frames: FrameRequestCallback[] = []
let now = 0

/** The room, as far as a hand has to do with it, and nothing that is drawn. */
export class FakeRoom {
  gaze = new Gaze()
  isAway = false
  /** The board is there from so far across on, and in sight as well from so small on. There
   * is no room at all without that. */
  board = Infinity
  /** Whether everything on the screen is on it. */
  isOnBoard = false
  beside: number | undefined = 0
  private hand?: FrameRequestCallback
  private isAwake = false

  private wake() {
    if (this.isAwake) return
    this.isAwake = true
    frames.push((now) => {
      this.isAwake = false
      const { hand } = this
      this.hand = undefined
      hand?.(now)
      if (this.gaze.step(16, false) || this.hand) this.wake()
    })
  }
  seen = () => seenFrom(shelves, this.gaze, screen.eye)
  from = (at: Way) =>
    seenFrom(shelves, { at, off: [0, 0], size: 1 }, screen.eye)
  /** What is on the front of the shelves at that spot of the screen: how far across from the
   * books, and up. */
  under = ([left, top]: [number, number]): [number, number] => {
    const { x, y, far } = this.seen()
    const { width, height } = screen
    return [x + (left - width / 2) * far, y - (top - height / 2) * far]
  }
  hurry = vi.fn(() => false)

  scene = {
    look: (way: Way, motion?: Motion) => {
      this.gaze.to(way, motion)
      this.wake()
    },
    at: () => this.gaze.at,
    goal: () => this.gaze.goal,
    whereIs: (x: number, y: number): Way => {
      const [across, up] = this.under([x, y])
      const row = shelves.rows.findIndex((row) => up > row.y - 38)
      const column = Math.abs(across) > 250 ? Math.sign(across) : 0
      return [column, row < 0 ? 2 : row]
    },
    reach: () => ({
      across: shelves.across,
      down: shelves.rows.map(({ look }) => look),
    }),
    hurry: () => this.hurry(),
    hand: {
      isFree: () => this.gaze.isFree,
      isAway: () => this.isAway,
      ...{ seen: this.seen, from: this.from },
      show: (view: View) => {
        this.gaze.hold(nearestTo(shelves, view, screen.eye))
        this.wake()
      },
      begin: (at: Way) =>
        this.gaze.hold(offFrom(shelves, this.seen(), at, screen.eye)),
      lookedAt: () => lookedAt(shelves, this.seen(), screen),
      middleOf: (at: Way) => middleOf(shelves, at),
      sides: () => ({ usual: usualOf(shelves, screen), whole }),
      besideBoard: () => this.beside,
      next: (step?: FrameRequestCallback) => {
        this.hand = step
        if (step) this.wake()
      },
      isOnBoard: (spot: [number, number]) =>
        this.isOnBoard || this.under(spot)[0] > this.board,
      straight: (spot: [number, number]) => spot,
    },
  } as unknown as ShelfScene
}

/** What all of it is in, which fills the screen. */
export class FakeHost extends EventTarget {
  clientWidth = screen.width
  clientHeight = screen.height
  dataset: Record<string, string> = {}
  has = new Set<string>()
  held: number[] = []
  getBoundingClientRect = () => ({ left: 0, top: 0, ...screen })
  querySelector = () => null
  closest = () => null
  contains = () => true
  setPointerCapture = (id: number) => this.held.push(id)
  toggleAttribute(name: string, isOn: boolean) {
    this.has[isOn ? 'add' : 'delete'](name)
  }
}

/** So many pictures, one after the other. */
export const show = (pictures = 200) => {
  for (let i = 0; i < pictures; i++) {
    now += 16
    for (const frame of frames.splice(0)) frame(now)
  }
}

/** For tests of what moves the shelves: each begins with them at rest. */
beforeEach(() => {
  frames = []
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) =>
    frames.push(frame),
  )
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('document', { activeElement: null })
})
afterEach(() => void vi.unstubAllGlobals())
