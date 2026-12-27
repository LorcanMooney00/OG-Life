import { afterEach, expect, it, vi } from 'vitest'
import { followMover, placeOf } from './glide'
import type { Place } from './place'
import { hangStill, stillAt } from './still'

vi.mock('./glide', () => ({ followMover: vi.fn(), placeOf: vi.fn() }))
afterEach(() => void vi.unstubAllGlobals())

const place = (scale: number): Place => ({
  spot: { left: -700, top: 64, width: 1829, height: 780 },
  middle: 422,
  pens: { green: 914 },
  zoom: 1,
  scale,
})
const SCREEN: [number, number] = [390, 844]
/** How large something looks, by how far it is from the eye. */
const eye = 2.3 * 844
const k = 390 / 372

it('puts all of it around the middle of the screen, where the reader looks', () => {
  const { at } = stillAt(place(1), SCREEN)
  expect(at).toMatchObject({ left: '-700px', top: '64px' })
  expect(at).toMatchObject({ wide: '1829px', high: '780px' })
  expect(at.middle).toBe('895px 358px')
})
it('has the wall go past a little slower than the board, and the pens faster', () => {
  const { at } = stillAt(place(1), SCREEN)
  expect(+at['wall-is']).toBeCloseTo(eye / (eye + 30 * k), 6)
  expect(+at['board-is']).toBe(1)
  expect(+at['pens-are']).toBeCloseTo(eye / (eye - 24), 6)
})
it('makes all of it smaller for whoever steps back', () => {
  const { at } = stillAt(place(0.93), SCREEN)
  expect(at['board-is']).toBe('0.93')
  expect(+at['wall-is']).toBeCloseTo(eye / (eye / 0.93 + 30 * k), 6)
})
it('lies right under the writing, however large that is and from anywhere', () => {
  for (const zoom of [0.2, 0.7, 1, 2])
    for (const scale of [1, 0.87]) {
      const { spot } = place(scale)
      const { at } = stillAt({ ...place(scale), zoom }, SCREEN)
      const [x, y] = at.middle.split(' ').map(parseFloat)
      /** How `.still-board` shows something so far from its corner. */
      const shown = (across: number, down: number) => [
        parseFloat(at.left) + x + (across - x) * +at['board-is'],
        parseFloat(at.top) + y + (down - y) * +at['board-is'],
      ]
      /** Where the writing on it is, for whoever has stepped back like that. */
      const written = (across: number, down: number) => [
        195 + (spot.left + across * zoom - 195) * scale,
        422 + (spot.top + down * zoom - 422) * scale,
      ]
      for (const [across, down] of [
        [0, 0],
        [1829, 780],
      ])
        shown(across, down).forEach((n, i) =>
          expect(n).toBeCloseTo(written(across, down)[i], 6),
        )
    }
})
it('has the wall closer for whoever has the board larger, as the room has it', () => {
  const wallIs = (zoom: number) =>
    +stillAt({ ...place(0.9), zoom }, SCREEN).at['wall-is']
  for (const zoom of [0.2, 2])
    expect(wallIs(zoom)).toBeCloseTo(eye / (eye / (0.9 * zoom) + 30 * k), 6)
})
it('leaves out a pen that nothing is written with', () => {
  const { green, blue } = stillAt(place(1), SCREEN).at
  expect([green, blue]).toEqual(['914px', ''])
})

it('goes along with the board only while one can see it', () => {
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
    parentElement: { matches: () => isDrawn, clientWidth: 390 },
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
  expect(goesTo(-700)).toBe('-700px')
  isDrawn = true
  expect(goesTo(-900)).toBeUndefined()
  // The device has taken the graphics away.
  isDrawn = false
  change()
  expect(put).toHaveBeenCalledWith('--left', '-900px')
  const [, { attributeFilter }] = observe.mock.calls[0]
  expect(attributeFilter).toEqual(['data-drawn'])
})
