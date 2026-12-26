import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { showUnfolded } from './showUnfolded'

vi.mock('../../lib/bookAnimation', () => ({ animateBooks: () => false }))
vi.mock('./glide', () => ({
  glide: (_: unknown, go: (behavior: string) => void) => go('instant'),
}))

const VIEW = 700
/** How wide a column is. */
const WIDE = 300
/** What the frame at the foot and all under it take, and the room over that. */
const FOOT = 108
const SPARE = 40
/** Where the columns begin, and where the one with the list does when it is held. */
const START = 32
const HEADING = 60
const THING = 44

/**
 * A board as a browser lays it out: a list of so many things under what else there is
 * today, `above` it, next to a column that is `beside` high. A phone is so wide.
 */
function lay(beside: number, things: number, above = 280, width = 390) {
  let isOpen = false
  let scrolled = 0
  let tall = above + HEADING
  const high = () => above + HEADING + (isOpen ? things * THING : 0)
  const all = () => Math.max(beside, high())
  const most = () => START + all() + SPARE + FOOT - VIEW
  const topmost = () => Math.min(START, VIEW - tall - FOOT - SPARE)
  /** Where the column with the list stands, from the top of the view. */
  const stands = () => {
    const free = all() - high()
    const itself = START - scrolled
    return itself + Math.min(free, Math.max(0, topmost() - itself))
  }
  const at = (top: () => number, height = 0) => ({
    getBoundingClientRect: () => ({ top: top(), bottom: top() + height }),
  })
  const board = {
    getBoundingClientRect: () => ({ top: 0, bottom: VIEW, width }),
    style: { scrollPaddingTop: '32px', scrollPaddingBottom: '160px' },
    get scrollTop() {
      return scrolled
    },
    set scrollTop(to: number) {
      scrolled = Math.max(0, Math.min(most(), to))
    },
    scrollTo: ({ top }: { top: number }) => {
      board.scrollTop = top
    },
  }
  const surface = { ...at(() => 14 - scrolled), style: { paddingTop: '18px' } }
  const column = {
    ...at(stands),
    parentElement: surface,
    offsetWidth: WIDE,
    getAnimations: () => [],
    get offsetHeight() {
      return high()
    },
    style: {
      get top() {
        return topmost() + 'px'
      },
      setProperty: (_: string, value: string) => {
        tall = parseFloat(value)
      },
    },
  }
  const heading = () => stands() + above
  const section = {
    ...at(heading),
    closest: (name: string) => (name === '.board' ? board : column),
    querySelectorAll: () =>
      Array.from({ length: isOpen ? things : 0 }, (_, i) =>
        at(() => heading() + HEADING + i * THING, THING),
      ),
  }
  return {
    heading,
    scrolled: () => scrolled,
    /** Where the last of the first three things ends. */
    third: () => heading() + HEADING + Math.min(3, things) * THING,
    unfoldFrom(y: number) {
      scrolled = Math.min(most(), y)
      const before = { heading: heading(), scrolled }
      showUnfolded(section as unknown as HTMLElement, () => (isOpen = true))
      return before
    },
  }
}

beforeEach(() => {
  vi.stubGlobal('getComputedStyle', (el: { style: object }) => el.style)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

it('keeps the heading where it was, however far down a long column is read', () => {
  for (const things of [12, 30, 60])
    for (const y of [0, 100, 400, 9999]) {
      const board = lay(1300, things)
      const before = board.unfoldFrom(y)
      expect(board.heading()).toBe(before.heading)
      expect(board.third()).toBeLessThanOrEqual(VIEW - 160)
    }
})

it('moves nothing when there is room for the whole list', () => {
  for (const above of [200, 320]) {
    const board = lay(1300, 3, above)
    const before = board.unfoldFrom(9999)
    expect(board.heading()).toBe(before.heading)
    expect(board.scrolled()).toBe(before.scrolled)
  }
})

it('moves up until the first things are clear of the tray', () => {
  for (const beside of [200, 1300]) {
    const board = lay(beside, 30, 400)
    const before = board.unfoldFrom(0)
    expect(board.third()).toBe(VIEW - 160)
    expect(board.heading()).toBeLessThan(before.heading)
  }
})

it('leaves the columns beside it alone if the whole list fits in with them', () => {
  const board = lay(1300, 5, 280, 1280)
  const before = board.unfoldFrom(9999)
  expect(board.scrolled()).toBe(before.scrolled)
  expect(board.heading()).toBeGreaterThanOrEqual(START)
  const longer = lay(1300, 30, 280, 1280)
  expect(longer.unfoldFrom(9999).heading).toBe(longer.heading())
})

it('moves on when the first things are still hidden beside them', () => {
  const board = lay(1300, 30, 400, 1280)
  board.unfoldFrom(20)
  expect(board.third()).toBe(VIEW - 160)
})

it('never moves the heading out of sight', () => {
  const board = lay(1300, 30, 500)
  board.unfoldFrom(300)
  expect(board.heading()).toBeGreaterThanOrEqual(START)
})
