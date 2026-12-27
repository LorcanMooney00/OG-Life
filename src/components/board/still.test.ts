import { afterEach, expect, it, vi } from 'vitest'
import { followMover, placeOf } from './glide'
import type { Place } from './place'
import { hangStill, stillAt } from './still'

vi.mock('./glide', () => ({ followMover: vi.fn(), placeOf: vi.fn() }))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const place = (scale: number): Place => ({
  spot: { left: -700, top: 64, width: 1829, height: 780 },
  middle: 422,
  pens: { green: 914 },
  zoom: 1,
  scale,
})
const SCREEN: [number, number] = [390, 844]

it('puts all of it around the middle of the screen, where the reader looks', () => {
  const at = stillAt(place(1), SCREEN)
  expect(at).toMatchObject({ left: '-700px', top: '64px' })
  expect(at).toMatchObject({ wide: '1829px', high: '780px' })
  expect(at.middle).toBe('895px 358px')
  expect(at['board-is']).toBe('1')
})
it('has the lamp shine further along beside a wide board, as in the room', () => {
  const beside = (width: number) => {
    const { spot, ...rest } = place(1)
    return +stillAt({ ...rest, spot: { ...spot, width } }, SCREEN).pool
  }
  expect(beside(1829)).toBe(1)
  expect(beside(2310)).toBeGreaterThan(1.1)
})
it('goes by how large the room is for how close the board is to the lamp', () => {
  const tallOn = (high: number) => +stillAt(place(1), [1470, high]).tall
  expect(tallOn(415)).toBeCloseTo(2 * tallOn(830))
})
it('leaves out a pen that nothing is written with', () => {
  const { green, blue } = stillAt(place(1), SCREEN)
  expect([green, blue]).toEqual(['914px', ''])
})

it('goes along with the board only while one can see it', () => {
  vi.useFakeTimers()
  let isDrawn = false
  let change = () => {}
  const observe = vi.fn()
  vi.stubGlobal(
    'MutationObserver',
    class {
      observe = observe
      constructor(changed: () => void) {
        change = changed
      }
    },
  )
  const put = vi.fn()
  hangStill({
    parentElement: {
      ...{ matches: () => isDrawn, clientWidth: 390, clientHeight: 844 },
    },
    ...{ toggleAttribute: () => {}, style: { setProperty: put } },
  } as unknown as HTMLElement)
  const [[moved]] = vi.mocked(followMover).mock.calls
  const goesTo = (left: number) => {
    vi.mocked(placeOf).mockReturnValue({
      ...place(1),
      spot: { ...place(1).spot, left },
    })
    put.mockClear()
    moved()
    return put.mock.calls.find(([name]) => name === '--left')?.[1]
  }
  const mirrors = () =>
    put.mock.calls.some(([name]) => name.startsWith('--mirror'))
  // It is laid out, and then put where it belongs.
  for (const left of [-600, -700]) {
    expect(goesTo(left)).toBe(left + 'px')
    expect(mirrors()).toBe(true)
  }
  vi.advanceTimersByTime(1000)
  // All of the board would have to be painted again for that.
  expect(goesTo(-800)).toBe('-800px')
  expect(mirrors()).toBe(false)
  isDrawn = true
  expect(goesTo(-900)).toBeUndefined()
  // The device has taken the graphics away.
  isDrawn = false
  change()
  expect(put).toHaveBeenCalledWith('--left', '-900px')
  expect(mirrors()).toBe(true)
  const [, { attributeFilter }] = observe.mock.calls[0]
  expect(attributeFilter).toEqual(['data-drawn'])
})
