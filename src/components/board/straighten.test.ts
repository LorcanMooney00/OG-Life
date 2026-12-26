import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { glide } from './glide'
import { columnAfter, straighten } from './straighten'

let isAnimated = true
vi.mock('../../lib/bookAnimation', () => ({ animateBooks: () => isAnimated }))

const stops = [26, 384, 742]
const [goals, today, upcoming] = stops

describe('where the board comes to rest', () => {
  const after = (from: number, at: number, across: number, down = 0) =>
    columnAfter(stops, at, { from, across, down })

  it('is the next column after a swipe across', () => {
    expect(after(today, 520, -140)).toBe(upcoming)
    expect(after(today, 240, 140)).toBe(goals)
  })
  it('is never more than one column on', () => {
    expect(after(goals, upcoming, -300)).toBe(today)
    expect(after(upcoming, goals, 300)).toBe(today)
  })
  it('is where it was if it hardly moved, or was pushed up or down', () => {
    expect(after(today, 420, -40)).toBe(today)
    expect(after(today, 500, -120, -200)).toBe(today)
    // Chrome may have turned it by itself.
    expect(after(today, upcoming, 5, -160)).toBe(today)
  })
  it('is the last column at the end of the board', () => {
    expect(after(upcoming, 830, -140)).toBe(upcoming)
    expect(columnAfter([0], 90, { from: 0, across: -90, down: 0 })).toBe(0)
  })
  it('is the nearest one if nobody swiped', () => {
    expect(columnAfter(stops, 520)).toBe(today)
    expect(columnAfter(stops, 600)).toBe(upcoming)
  })
})

/** A board of three columns, which arrives as soon as it is told to move. */
class Board extends EventTarget {
  scrollLeft = today
  scrollTop = 0
  dataset: Record<string, string> = {}
  isTurning = false
  closest = () => (this.isTurning ? this : null)
  contains = () => true
  scrollTo = vi.fn(({ left }: { left: number }) => this.moveTo(left))
  moveTo(left: number) {
    this.scrollLeft = left
    this.dispatchEvent(new Event('scroll'))
  }
}
let board: Board
let leave: () => void
const asView = () => board as unknown as HTMLElement

const touch = (type: string, x: number, y: number, others: object[] = []) => {
  const finger = { clientX: x, clientY: y }
  board.dispatchEvent(
    Object.assign(new Event(type), {
      touches: type === 'touchstart' ? [finger, ...others] : others,
      changedTouches: [finger],
    }),
  )
}
/** The finger goes that far, and the board stands at `left` when it is lifted. */
const swipe = (left: number, across: number, down = 0) => {
  touch('touchstart', 200, 500)
  board.moveTo(left)
  touch('touchend', 200 + across, 500 + down)
}
const passes = () => vi.advanceTimersByTime(2000)

beforeEach(() => {
  vi.useFakeTimers()
  isAnimated = true
  board = new Board()
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('document', { activeElement: null })
  leave = straighten(asView(), () => stops)
})
afterEach(() => {
  leave()
  vi.runAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('straightening', () => {
  it('begins once the board has come to rest, without being told so', () => {
    swipe(520, -140)
    expect(board.scrollLeft).toBe(520)
    passes()
    expect(board.scrollLeft).toBe(upcoming)
    expect(board.scrollTo).toHaveBeenCalledExactlyOnceWith({
      left: upcoming,
      behavior: 'smooth',
    })
  })
  it('begins at once where the browser says that it is at rest', () => {
    swipe(520, -140)
    board.dispatchEvent(new Event('scrollend'))
    expect(board.scrollLeft).toBe(upcoming)
  })
  it('does not glide if nothing should move', () => {
    isAnimated = false
    swipe(520, -140)
    passes()
    expect(board.scrollTo).toHaveBeenCalledExactlyOnceWith({
      left: upcoming,
      behavior: 'instant',
    })
  })
  it('waits for the last finger', () => {
    touch('touchstart', 200, 500)
    board.moveTo(520)
    passes()
    touch('touchend', 60, 500, [{ clientX: 90, clientY: 90 }])
    passes()
    expect(board.scrollLeft).toBe(520)
    touch('touchend', 60, 500)
    passes()
    expect(board.scrollLeft).toBe(upcoming)
  })
  it('waits while somebody writes', () => {
    const field = { matches: () => true }
    vi.stubGlobal('document', { activeElement: field })
    swipe(520, -140)
    passes()
    expect(board.scrollLeft).toBe(520)
    vi.stubGlobal('document', { activeElement: null })
    board.dispatchEvent(new Event('focusout'))
    passes()
    expect(board.scrollLeft).toBe(upcoming)
  })
  it('waits for the turn to the shelf and back', () => {
    board.isTurning = true
    swipe(520, -140)
    passes()
    expect(board.scrollLeft).toBe(520)
    board.isTurning = false
    board.moveTo(521)
    passes()
    expect(board.scrollLeft).toBe(upcoming)
  })
  it('leaves the board where a sign takes it', () => {
    for (const isGlide of [true, false]) {
      isAnimated = isGlide
      board.scrollLeft = goals
      touch('touchstart', 380, 200)
      touch('touchend', 380, 200)
      board.dispatchEvent(new Event('click'))
      glide(asView(), () => board.moveTo(today))
      passes()
      expect(board.scrollLeft).toBe(today)
    }
  })
  it('leaves it to keys and a wheel how far they move it', () => {
    for (const type of ['keydown', 'wheel']) {
      board.dispatchEvent(new Event(type))
      board.moveTo(520)
      passes()
      expect(board.scrollLeft).toBe(520)
    }
  })
})
