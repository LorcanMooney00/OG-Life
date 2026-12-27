import { afterEach, expect, it, vi } from 'vitest'
import { followMover, placeOf } from './glide'
import type { Place } from './place'
import { ACROSS, REACH } from '../../scene/whiteboard/opposite'
import { OUT } from '../../scene/whiteboard/shapes'
import { lensFor } from '../../scene/walk'
import { hangStill, mirrorAt, stillAt } from './still'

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
/** The same for the board when it is that large, seen through the lens for that. */
const farFor = (size: number) => (eye * lensFor(size)) / size

it('puts all of it around the middle of the screen, where the reader looks', () => {
  const at = stillAt(place(1), SCREEN)
  expect(at).toMatchObject({ left: '-700px', top: '64px' })
  expect(at).toMatchObject({ wide: '1829px', high: '780px' })
  expect(at.middle).toBe('895px 358px')
})
it('has the wall go past a little slower than the board, and the pens faster', () => {
  const at = stillAt(place(1), SCREEN)
  expect(+at['wall-is']).toBeCloseTo(eye / (eye + 30 * k), 6)
  expect(+at['board-is']).toBe(1)
  expect(+at['pens-are']).toBeCloseTo(eye / (eye - 24), 6)
})
it('makes all of it smaller for whoever steps back', () => {
  const at = stillAt(place(0.93), SCREEN)
  expect(at['board-is']).toBe('0.93')
  const far = farFor(0.93)
  expect(+at['wall-is']).toBeCloseTo((0.93 * far) / (far + 30 * k), 6)
})
it('lies right under the writing, however large that is and from anywhere', () => {
  for (const zoom of [0.2, 0.7, 1, 2])
    for (const scale of [1, 0.87]) {
      const { spot } = place(scale)
      const at = stillAt({ ...place(scale), zoom }, SCREEN)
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
    +stillAt({ ...place(0.9), zoom }, SCREEN)['wall-is']
  for (const zoom of [0.2, 0.7, 2]) {
    const far = farFor(0.9 * zoom)
    expect(wallIs(zoom)).toBeCloseTo((0.9 * zoom * far) / (far + 30 * k), 6)
  }
})
it('has the other side of the room where one would see it in the laminate', () => {
  for (const zoom of [0.4, 1, 2])
    for (const [left, top] of [
      [-700, 64],
      [-200, -300],
    ]) {
      const { spot } = place(1)
      const from = { ...place(0.9), zoom, spot: { ...spot, left, top } }
      const [wide, across, down] = Object.values(mirrorAt(from, SCREEN)).map(
        (px) => parseFloat(px),
      )
      /** Where the page shows a spot of that wall, from the corner of the board. */
      const shown = (x: number, y: number) => [
        1829 / 2 + across + (x / (2 * REACH * k)) * wide,
        down + (0.5 - y / (2 * REACH * k)) * wide,
      ]
      // It looks as if it were as far behind the board as it is before it.
      const [x0, y0] = [(195 - left) / zoom, (422 - top) / zoom]
      const far = farFor(0.9 * zoom)
      const seen = (x: number, y: number) =>
        [
          [x0, 1829 / 2 + x],
          [y0, -OUT - y],
        ].map(([a, b]) => a + ((b - a) * far) / (far + ACROSS * k))
      for (const [x, y] of [
        [0, 0],
        [880 * k, 330 * k],
        [-960 * k, -800 * k],
      ])
        shown(x, y).forEach((n, i) => expect(n).toBeCloseTo(seen(x, y)[i], 6))
    }
})
it('leaves out a pen that nothing is written with', () => {
  const { green, blue } = stillAt(place(1), SCREEN)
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
  const mirrors = () =>
    put.mock.calls.some(([name]) => name.startsWith('--mirror'))
  expect(goesTo(-700)).toBe('-700px')
  expect(mirrors()).toBe(true)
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
