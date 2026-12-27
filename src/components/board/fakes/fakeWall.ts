import { afterEach, beforeEach, expect, vi } from 'vitest'
import { placeOf, setMover } from '../glide'
import { Mover } from '../mover'
import type { Drawn } from '../place'

/** A scroller as the browser has it: only whole pixels, and never past its end. There are
 * 100 of them past each edge of the screen. */
class Wall extends EventTarget {
  style = { transform: '' }
  dataset: Record<string, string> = {}
  /** What the room around it says while the scene moves it. */
  room: object | null = null
  clientWidth = 1000
  clientHeight = 900
  offsetLeft = -100
  offsetTop = -100
  parentElement = {
    ...{ clientWidth: 800, clientHeight: 700 },
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  }
  private left = 2000
  private top = 1500
  /** The wall right around the board, and the board. */
  parts: Record<string, { offsetHeight: number }> = {
    '.board-room': {
      ...{ style: { transform: '' } },
      ...{ offsetLeft: 2000, offsetWidth: 2500 },
      ...{ offsetTop: 1500, offsetHeight: 1200 },
    },
    '.whiteboard': {
      ...{ offsetLeft: 150, offsetWidth: 2200 },
      ...{ offsetTop: 170, offsetHeight: 900 },
    },
  }
  /** Something on it has got so much shorter, as when lines are ticked off. */
  getShorter(by: number) {
    for (const part of Object.values(this.parts)) part.offsetHeight -= by
    mover.tell()
  }
  closest() {
    return this.room
  }
  querySelector = (name: string) => this.parts[name]
  get scrollLeft() {
    return this.left
  }
  set scrollLeft(to: number) {
    this.left = Math.max(0, Math.min(8000, Math.round(to)))
  }
  get scrollTop() {
    return this.top
  }
  set scrollTop(to: number) {
    this.top = Math.max(0, Math.min(6000, Math.round(to)))
  }
}
export const drawn: Drawn = {
  spot: { left: 2050, top: 1570, width: 2200, height: 900 },
  within: [150, 170],
  middle: 350,
  pens: { green: 1400 },
}
export let view: Wall
export let mover: Mover
let frames: FrameRequestCallback[] = []
let now = 0

/** So many pictures, one after the other. */
export const show = (pictures: number) => {
  for (let i = 0; i < pictures; i++) {
    now += 16
    for (const frame of frames.splice(0)) frame(now)
  }
}
/** Where it is, counted from where the board begins at the edge of the screen. */
export const gone = () => [mover.at[0] - 2000, mover.at[1] - 1500]
export const scrolled = () => [view.scrollLeft - 2000, view.scrollTop - 1500]
/** Where one sees the writing, by what the browser was told. */
export const writing = () => {
  const [x = 0, y = 0, scale = 1] = (
    view.style.transform.match(/-?[\d.]+(e-\d+)?/g) ?? []
  ).map(Number)
  const [left, top] = scrolled()
  return [left - x / scale, top - y / scale]
}
/** Where a spot of the board is on the screen: how far in it is from its corner. */
export const seenAt = ([x, y]: number[]) => {
  const { spot, zoom, scale, middle } = placeOf()!
  const seen = (at: number, middle: number) => middle + scale * (at - middle)
  return [seen(spot.left + zoom * x, 400), seen(spot.top + zoom * y, middle)]
}
/** And which spot of it is there. */
export const underAt = ([x, y]: number[]) => {
  const { spot, zoom, scale, middle } = placeOf()!
  const from = (at: number, middle: number) => middle + (at - middle) / scale
  return [
    (from(x, 400) - spot.left) / zoom,
    (from(y, middle) - spot.top) / zoom,
  ]
}
export const close = (now: number[], was: number[], digits = 6) =>
  now.forEach((n, i) => expect(n).toBeCloseTo(was[i], digits))

/** For tests of what moves the board: each begins with it at rest. */
beforeEach(() => {
  frames = []
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) =>
    frames.push(frame),
  )
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('document', { activeElement: null })
  view = new Wall()
  mover = new Mover(view as unknown as HTMLElement)
  mover.halt()
  setMover(mover, { straight: (x) => x, drawn: () => drawn })
})
afterEach(() => {
  setMover()
  vi.unstubAllGlobals()
})
