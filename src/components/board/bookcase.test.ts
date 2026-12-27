import { expect, it, vi } from 'vitest'
import { goToBookcase, isOnBookcase } from './bookcase'
import { placeOf } from './glide'

vi.mock('./glide', () => ({ placeOf: vi.fn() }))

/** A screen of 1470 by 830, with a board of 2560 by 620 on the wall there. */
const see = (zoom: number, left: number, top: number, isDrawn = true) => {
  const spot = { left, top, width: 2560, height: 620 }
  vi.mocked(placeOf).mockReturnValue({
    ...{ spot, zoom, scale: 1, middle: 415, pens: {} },
  })
  return {
    closest: () => (isDrawn ? {} : null),
    parentElement: {
      ...{ clientWidth: 1470, clientHeight: 830 },
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
    },
  } as unknown as HTMLElement
}

it('knows the bookcase from the wall and from the board', () => {
  // The board is 279 high there, and begins at 250.
  const view = see(0.45, 250, 240)
  expect(isOnBookcase(view, [60, 400])).toBe(true)
  // Beside it, over it, under it, and on the board.
  for (const spot of [
    [200, 400],
    [60, 120],
    [60, 600],
    [700, 400],
  ] as [number, number][])
    expect(isOnBookcase(view, spot)).toBe(false)
})
it('has none in sight right in front of the board', () => {
  expect(isOnBookcase(see(1, 195, 90), [0, 400])).toBe(false)
})
it('has none before the room is drawn', () => {
  expect(isOnBookcase(see(0.45, 250, 240, false), [60, 400])).toBe(false)
})
it('goes there with the tab', () => {
  const click = vi.fn()
  const frame = { querySelector: () => ({ click }) }
  goToBookcase({ closest: () => frame } as unknown as HTMLElement)
  expect(click).toHaveBeenCalledOnce()
})
