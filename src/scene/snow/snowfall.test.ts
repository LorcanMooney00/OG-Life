import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Shelf } from '../shelf'
import { Snowfall } from './snowfall'

const SCREEN = 1000 / 60

/** A shelf that only counts how often it is drawn, with and without its snow. */
function setUp({ isStill = false, isInSight = true, works = true } = {}) {
  const drawn: string[] = []
  const things = {
    weather: { isStill, step: vi.fn() },
    ball: isInSight ? {} : null,
    isApart: false,
  }
  const pane = {
    show: vi.fn(() => true),
    hide: vi.fn(),
    draw: vi.fn(() => works),
  }
  const shelf = {
    things,
    paint: () => drawn.push(things.isApart ? 'without' : 'with'),
  }
  const make = vi.fn(() => pane)
  const snowfall = new Snowfall(shelf as unknown as Shelf, make)
  return { snowfall, things, pane, drawn, make }
}

describe('the snow while the shelf rests', () => {
  let isHidden = false
  beforeEach(() => {
    isHidden = false
    vi.useFakeTimers()
    // The screen asks for a picture only while the page can be seen.
    const ask = (then: (now: number) => void) =>
      setTimeout(
        () => (isHidden ? ask(then) : then(performance.now())),
        SCREEN - (performance.now() % SCREEN),
      )
    vi.stubGlobal('requestAnimationFrame', ask)
    vi.stubGlobal('cancelAnimationFrame', clearTimeout)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('falls about 30 times a second, and the shelf is drawn once', () => {
    const { snowfall, pane, drawn } = setUp()
    snowfall.start()
    vi.advanceTimersByTime(10_000)
    expect(drawn).toEqual(['without'])
    expect(pane.draw.mock.calls.length).toBeGreaterThan(270)
    expect(pane.draw.mock.calls.length).toBeLessThan(310)
  })

  it.each([
    ['with reduced motion', { isStill: true }],
    ['while the globe is out of sight', { isInSight: false }],
  ])('never starts %s', (_, how) => {
    const { snowfall, drawn, make } = setUp(how)
    snowfall.start()
    vi.advanceTimersByTime(1000)
    expect(make).not.toHaveBeenCalled()
    expect(drawn).toEqual([])
  })

  it('goes back into the picture as soon as the shelf moves', () => {
    const { snowfall, things, pane } = setUp()
    snowfall.start()
    vi.advanceTimersByTime(1000)
    expect(things.isApart).toBe(true)
    snowfall.stop()
    expect(things.isApart).toBe(false)
    expect(pane.hide).toHaveBeenCalledOnce()
    const before = pane.draw.mock.calls.length
    vi.advanceTimersByTime(1000)
    expect(pane.draw.mock.calls.length).toBe(before)
  })

  it('rests while nobody can see the page', () => {
    const { snowfall, pane } = setUp()
    snowfall.start()
    vi.advanceTimersByTime(1000)
    isHidden = true
    const before = pane.draw.mock.calls.length
    vi.advanceTimersByTime(60_000)
    expect(pane.draw.mock.calls.length).toBe(before)
    isHidden = false
    vi.advanceTimersByTime(1000)
    expect(pane.draw.mock.calls.length).toBeGreaterThan(before + 25)
  })

  it('stands still in the picture on a device that cannot do this', () => {
    const { snowfall, things, drawn } = setUp({ works: false })
    snowfall.start()
    vi.advanceTimersByTime(1000)
    expect(drawn).toEqual(['without', 'with'])
    expect(things.isApart).toBe(false)
    snowfall.start()
    vi.advanceTimersByTime(1000)
    expect(drawn).toHaveLength(2)
  })
})
