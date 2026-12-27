import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { apart, FRAME, hangBoard } from './forTests'
import { HIGHER } from './size'

// The plan of the room asks whether it is dark.
const appearance = { appearance: 'light' }
beforeAll(() => {
  vi.stubGlobal('document', { documentElement: { dataset: appearance } })
})
afterAll(() => {
  vi.unstubAllGlobals()
})

/** What a reader sees who has just got to a small board, with the bookcase beside it. It has
 * got that much higher on the way, or does so now. */
function arrived(when: 'on the way' | 'now') {
  const zoom = 0.3
  const set = hangBoard('phone', zoom, [300, 0])
  const { drawn, had, look, next, page, plans, stand, wall } = set
  wall.rest(0)
  wall.hang(page)
  wall.go(1)
  look()
  while (wall.at < 0.6) next()
  const grow = (isSoft = true) => {
    stand.spot.height += 240
    if (when === 'now') wall.refresh(isSoft)
  }
  if (when === 'on the way') grow()
  while (wall.place === 'between') next()
  /** How far on the screen the bookcase reaches over the upper edge of the board, and down
   * from that, and how many times as high as the board it is. */
  const reach = () => {
    const { bookcase, board } = plans.at(-1)!
    const up = bookcase.top - board.top
    const down = board.top - bookcase.foot
    const higher = (up + down) / (board.top - board.foot)
    return { up: zoom * up, down: zoom * down, higher }
  }
  const isDue = () => {
    const high = zoom * stand.spot.height
    const { up, down, higher } = reach()
    expect(up).toBeCloseTo((HIGHER - 1) * high)
    expect(down).toBeCloseTo(high)
    expect(higher).toBeCloseTo(HIGHER)
  }
  /** Goes on until nothing moves. Says how long that took. */
  const follows = () => {
    let [was, time] = [reach(), 0]
    for (let goesOn = true; goesOn; time += FRAME) {
      goesOn = next()
      const now = reach()
      // The bookcase is softly on its way, and the board stays where the page has it.
      for (const edge of ['up', 'down'] as const)
        expect(Math.abs(now[edge] - was[edge])).toBeLessThan(9)
      expect(apart(drawn(), had())).toBeLessThan(0.01)
      was = now
    }
    return time
  }
  return { ...set, follows, grow, isDue, reach }
}

describe('the bookcase beside a board that grows', () => {
  it.each(['on the way', 'now'] as const)('softly follows, %s', (when) => {
    const { follows, grow, isDue, reach, wall } = arrived(when)
    const { up, down } = reach()
    if (when === 'now') {
      grow()
      // At first it is where it was.
      expect(reach().up).toBeCloseTo(up)
      expect(reach().down).toBeCloseTo(down)
    }
    expect(wall.isGrowing).toBe(true)
    const took = follows()
    isDue()
    expect(took).toBeGreaterThan(400)
    expect(took).toBeLessThan(650)
  })

  it('stays as it is by then for whoever turns back', () => {
    const { isDue, next, reach, wall } = arrived('on the way')
    for (let i = 0; i < 8; i++) next()
    const now = reach()
    expect(now.higher).toBeLessThan(HIGHER - 0.01)
    wall.go(0)
    while (wall.at > 0.5) {
      next()
      expect(reach()).toEqual(now)
    }
    while (next());
    isDue()
  })

  it('is as high at once for a reader who wants nothing to move', () => {
    const { grow, isDue, next } = arrived('now')
    grow(false)
    isDue()
    expect(next()).toBe(false)
  })
})
