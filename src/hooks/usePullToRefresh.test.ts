import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { usePullToRefresh } from './usePullToRefresh'

/** What was last said of each thing that the hook keeps: how far it is pulled, whether it
 * refreshes, and whether it is being pulled. */
const kept = vi.hoisted(() => [] as unknown[])
vi.mock('react', () => ({
  useRef: (current: unknown) => ({ current }),
  useEffect: (run: () => void) => void run(),
  useState: (first: unknown) => {
    const at = kept.push(first) - 1
    return [first, (next: unknown) => (kept[at] = next)]
  },
}))
const [pulled, isPulling] = [() => kept[0], () => kept[2]]

/** Something on the page, in a scroller of its own or not. */
class Thing extends EventTarget {
  scroller: object | null = null
  closest = (names: string) =>
    names === '[data-scrolls]' ? this.scroller : null
}
let main: Thing & { scrollTop: number; dataset: Record<string, string> }
let on: Thing

/** Fingers at these heights. The first of them is told of. */
const touch = (type: string, ...heights: number[]) => {
  const touches = heights.map((clientY) => ({ clientX: 100, clientY }))
  const event = Object.assign(new Event(type, { cancelable: true }), {
    touches,
  })
  Object.defineProperty(event, 'target', { value: on })
  main.dispatchEvent(event)
}

beforeEach(() => {
  kept.length = 0
  vi.stubGlobal('Element', Thing)
  vi.stubGlobal('HTMLElement', Thing)
  vi.stubGlobal('document', { activeElement: null })
  main = Object.assign(new Thing(), { scrollTop: 0, dataset: {} })
  on = new Thing()
  const scrollRef = { current: main as unknown as HTMLElement }
  usePullToRefresh({ scrollRef, onRefresh: () => {} })
})
afterEach(() => vi.unstubAllGlobals())

it('is pulled down from the very top of a page, and from nowhere else', () => {
  touch('touchstart', 100)
  touch('touchmove', 200)
  expect(isPulling()).toBe(true)
  expect(pulled()).toBeGreaterThan(30)
  touch('touchend')
  expect([isPulling(), pulled()]).toEqual([false, 0])
  main.scrollTop = 40
  touch('touchstart', 100)
  touch('touchmove', 200)
  expect(isPulling()).toBe(false)
})
it('knows how far down the top of a page is that says so', () => {
  const pull = (scrollTop: number) => {
    on.scroller = { scrollTop, dataset: { top: '1578' } }
    touch('touchstart', 100)
    touch('touchmove', 200)
    const isPulled = isPulling()
    touch('touchend')
    return isPulled
  }
  // Some screens have no dot right there, and it is a little beside it.
  expect([1578, 1578.4, 1570].map(pull)).toEqual([true, true, true])
  expect([1579, 1700].map(pull)).toEqual([false, false])
})
it('is never pulled by two fingers, nor by the one that is left of them', () => {
  touch('touchstart', 100, 300)
  touch('touchmove', 200, 400)
  expect(isPulling()).toBe(false)
  touch('touchmove', 300)
  expect(isPulling()).toBe(false)
})
it('goes back up when a second finger comes', () => {
  for (const type of ['touchstart', 'touchmove']) {
    touch('touchstart', 100)
    touch('touchmove', 200)
    expect(isPulling()).toBe(true)
    // On something else, the page hears of it only once they move.
    touch(type, 200, 300)
    expect([isPulling(), pulled()]).toEqual([false, 0])
    touch('touchmove', 260)
    expect(isPulling()).toBe(false)
    touch('touchend')
  }
})
