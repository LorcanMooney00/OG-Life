import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Shelf } from '../shelf'
import { Snowfall } from './snowfall'

/** A shelf that only counts how often it is drawn, with and without its snow. The globe on
 * it is so `large` on the screen. */
function setUp({ isStill = false, large = 200, works = true } = {}) {
  const drawn: string[] = []
  const weather = {
    ...{ isStill, isLively: false, isSettled: false },
    ...{ step: vi.fn(), touch: vi.fn() },
  }
  const things = { weather, ball: large ? { large } : null, isApart: false }
  const pane = {
    ...{ show: vi.fn(() => true), hide: vi.fn(), close: vi.fn() },
    draw: vi.fn((): boolean => works),
  }
  const shelf = {
    things,
    paint: () => drawn.push(things.isApart ? 'without' : 'with'),
  }
  let lose = () => {}
  const make = vi.fn((lost: () => void) => {
    lose = lost
    return pane
  })
  const snowfall = new Snowfall(shelf as unknown as Shelf, make)
  const shown = () => pane.draw.mock.calls.length
  /** How many pictures there are of it in the next while. */
  const count = (ms: number) => {
    const before = shown()
    vi.advanceTimersByTime(ms)
    return shown() - before
  }
  return {
    ...{ snowfall, things, weather, pane, drawn, make, count },
    lose: () => lose(),
  }
}

describe('the snow while the shelf rests', () => {
  /** How often the screen shows a picture, or 0 while the page is hidden. */
  let rate = 60
  beforeEach(() => {
    rate = 60
    vi.useFakeTimers()
    const ask = (then: (now: number) => void): unknown => {
      const screen = 1000 / (rate || 60)
      const next = screen - (performance.now() % screen)
      return setTimeout(
        () => (rate ? then(performance.now()) : ask(then)),
        next,
      )
    }
    vi.stubGlobal('requestAnimationFrame', ask)
    vi.stubGlobal('cancelAnimationFrame', clearTimeout)
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('document', new EventTarget())
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it.each([60, 90, 120])(
    'falls about 20 times a second at %i Hz, or 30 while it whirls',
    (hertz) => {
      rate = hertz
      const { snowfall, weather, drawn, count } = setUp()
      snowfall.start()
      const calm = count(10_000)
      expect(calm).toBeGreaterThan(170)
      expect(calm).toBeLessThan(230)
      weather.isLively = true
      const lively = count(10_000)
      expect(lively).toBeGreaterThan(280)
      expect(lively).toBeLessThan(320)
      // The shelf itself was only drawn once for all that.
      expect(drawn).toEqual(['without'])
    },
  )

  it.each([
    ['with reduced motion', { isStill: true }],
    ['while the globe is out of sight', { large: 0 }],
    ['from too far away to make out any', { large: 23 }],
  ])('never starts %s', (_, how) => {
    const { snowfall, drawn, make } = setUp(how)
    expect(snowfall.start()).toBe(false)
    vi.advanceTimersByTime(1000)
    expect(make).not.toHaveBeenCalled()
    expect(drawn).toEqual([])
  })

  it('goes back into the picture as soon as the shelf moves', () => {
    const { snowfall, things, pane, count } = setUp({ large: 41 })
    expect(snowfall.start()).toBe(true)
    expect(count(1000)).toBeGreaterThan(10)
    expect(things.isApart).toBe(true)
    snowfall.stop()
    expect(things.isApart).toBe(false)
    expect(pane.hide).toHaveBeenCalledOnce()
    expect(count(1000)).toBe(0)
  })

  it('rests while nobody can see the page', () => {
    const { snowfall, count } = setUp()
    snowfall.start()
    count(1000)
    rate = 0
    expect(count(60_000)).toBe(0)
    rate = 60
    expect(count(1000)).toBeGreaterThan(10)
  })

  it.each(['pointerdown', 'keydown', 'wheel', 'visibilitychange'])(
    'ends once it has settled, until there is a %s',
    (sign) => {
      const { snowfall, weather, pane, count } = setUp()
      snowfall.start()
      count(1000)
      weather.isSettled = true
      count(100)
      expect(count(60_000)).toBe(0)
      // It is drawn no more, but nothing of it is taken away either.
      expect(pane.hide).not.toHaveBeenCalled()
      weather.touch.mockImplementation(() => (weather.isSettled = false))
      const where = sign === 'visibilitychange' ? document : window
      where.dispatchEvent(new Event(sign))
      expect(count(1000)).toBeGreaterThan(10)
    },
  )

  it('needs only one canvas, and gives it back once the shelf is closed', () => {
    const { snowfall, pane, make, weather } = setUp()
    for (let i = 0; i < 3; i++) {
      snowfall.start()
      vi.advanceTimersByTime(1000)
      snowfall.close()
      vi.advanceTimersByTime(1000)
    }
    expect(make).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(10_000)
    expect(pane.close).toHaveBeenCalledOnce()
    window.dispatchEvent(new Event('keydown'))
    expect(weather.touch).not.toHaveBeenCalled()
    snowfall.start()
    vi.advanceTimersByTime(1000)
    expect(make).toHaveBeenCalledTimes(2)
  })

  it('stands still in the picture on a device that cannot do this', () => {
    const { snowfall, things, drawn, count } = setUp({ works: false })
    snowfall.start()
    count(1000)
    expect(drawn).toEqual(['without', 'with'])
    expect(things.isApart).toBe(false)
    snowfall.start()
    count(1000)
    expect(drawn).toHaveLength(2)
  })

  it('does so too when either canvas is lost, but not over an open book', () => {
    const { snowfall, drawn, count, lose } = setUp()
    snowfall.start()
    count(1000)
    lose()
    expect(drawn).toEqual(['without', 'with'])
    expect(count(1000)).toBe(0)
    lose()
    expect(drawn).toHaveLength(2)
  })
})
