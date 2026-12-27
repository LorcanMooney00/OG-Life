import { afterEach, expect, it, vi } from 'vitest'
import { isPageLarger, letPageShrink } from './largerPage'

afterEach(() => vi.unstubAllGlobals())

it('lets two fingers make the page small again for as long as that is larger', () => {
  const seen = Object.assign(new EventTarget(), { scale: 1.6 })
  vi.stubGlobal('window', { visualViewport: seen })
  const had = new Set<string>()
  const toggleAttribute = (name: string, isOn: boolean) =>
    isOn ? had.add(name) : had.delete(name)
  const stop = letPageShrink({ toggleAttribute } as unknown as HTMLElement)
  expect(had).toEqual(new Set(['data-larger-page']))
  const get = (scale: number) => {
    Object.assign(seen, { scale }).dispatchEvent(new Event('resize'))
    return isPageLarger()
  }
  // Browsers are not always quite exact about it.
  expect(get(1.02)).toBe(false)
  expect(had.size).toBe(0)
  expect(get(1.3)).toBe(true)
  expect(had.size).toBe(1)
  stop()
  get(1)
  expect(had.size).toBe(1)
})
it('knows browsers that never make a page larger', () => {
  vi.stubGlobal('window', {})
  expect(isPageLarger()).toBe(false)
})
