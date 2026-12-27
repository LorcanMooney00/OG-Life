import { expect, it, vi } from 'vitest'
import { readyLibrary } from '../../scene/library'
import { goToBookcase, isOnBookcase } from './bookcase'

vi.mock('../../scene/library', () => ({ readyLibrary: vi.fn() }))

/** A page that begins a little further in than the window. */
const view = {
  parentElement: { getBoundingClientRect: () => ({ left: 10, top: 20 }) },
} as unknown as HTMLElement

it('asks the room for what is on that spot of the page', () => {
  const inRoom = vi.fn(([x]: number[]) => x < 60)
  const library = { isOnBookcase: inRoom } as unknown as ReturnType<
    typeof readyLibrary
  >
  vi.mocked(readyLibrary).mockReturnValue(library)
  expect(isOnBookcase(view, [69, 400])).toBe(true)
  expect(inRoom).toHaveBeenCalledWith([59, 380])
  expect(isOnBookcase(view, [71, 400])).toBe(false)
})
it('has none before the room is drawn', () => {
  vi.mocked(readyLibrary).mockReturnValue(null)
  expect(isOnBookcase(view, [60, 400])).toBe(false)
})
it('goes there with the tab', () => {
  const click = vi.fn()
  const frame = { querySelector: () => ({ click }) }
  goToBookcase({ closest: () => frame } as unknown as HTMLElement)
  expect(click).toHaveBeenCalledOnce()
})
