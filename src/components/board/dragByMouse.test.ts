import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { dragByMouse } from './dragByMouse'

vi.mock('../../lib/bookAnimation', () => ({ animateBooks: () => true }))

/** A board that says nothing when it is moved, as Safari does for a while. */
class Board extends EventTarget {
  scrollLeft = 384
  scrollTop = 0
  dataset = {}
  style = {}
  scrollTo(to: number | ScrollToOptions, top = 0) {
    this.scrollLeft = typeof to === 'number' ? to : to.left!
    this.scrollTop = top
  }
}
let page: EventTarget
let board: Board

const send = (to: EventTarget, type: string, clientX: number) =>
  to.dispatchEvent(
    Object.assign(new Event(type), {
      pointerType: 'mouse',
      button: 0,
      clientX,
      clientY: 500,
    }),
  )

beforeEach(() => {
  vi.useFakeTimers()
  page = new EventTarget()
  board = Object.assign(new Board(), { closest: () => null })
  vi.stubGlobal('window', page)
  dragByMouse(board as unknown as HTMLElement, () => [26, 384, 742])
})
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('goes along with the mouse, and then to the nearest column', () => {
  for (const [far, column] of [
    [-100, 384],
    [-200, 742],
    [230, 26],
  ]) {
    board.scrollLeft = 384
    send(board, 'pointerdown', 600)
    send(page, 'pointermove', 600 + far)
    expect(board.scrollLeft).toBe(384 - far)
    send(page, 'pointerup', 600 + far)
    expect(board.scrollLeft).toBe(column)
    vi.runAllTimers()
  }
})
