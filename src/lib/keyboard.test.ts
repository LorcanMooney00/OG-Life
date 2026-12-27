import { afterEach, expect, it, vi } from 'vitest'
import { behindKeyboard, isAboveKeyboard } from './keyboard'

afterEach(() => vi.unstubAllGlobals())
const line = (bottom: number) =>
  ({ getBoundingClientRect: () => ({ bottom }) }) as Element

it('knows whether a line is above the keyboard, with the choices under it', () => {
  vi.stubGlobal('window', { visualViewport: { offsetTop: 40, height: 400 } })
  expect(isAboveKeyboard(line(370))).toBe(true)
  expect(isAboveKeyboard(line(390))).toBe(false)
  // They are as much larger as the board is.
  expect(isAboveKeyboard(line(370), 2)).toBe(false)
  expect(isAboveKeyboard(line(300), 2)).toBe(true)
})
it('knows how much of the choices is behind the keyboard, once that is open', () => {
  /** A line that ends there, on a board that is so large. */
  const at = (bottom: number, large = 1) => {
    const rect = { top: bottom - 44 * large, bottom }
    const line = { getBoundingClientRect: () => rect, closest: () => board }
    return behindKeyboard(line as unknown as Element, large)
  }
  // It goes on for 100 pixels past the screen, and 89 are under the head of the page.
  const parentElement = { getBoundingClientRect: () => ({ top: 0 }) }
  const board = { offsetTop: -100, parentElement }
  vi.stubGlobal('getComputedStyle', () => ({ scrollPaddingTop: '189px' }))
  vi.stubGlobal('document', { documentElement: { clientHeight: 800 } })
  const seen = { offsetTop: 0, height: 500, scale: 1 }
  vi.stubGlobal('window', { visualViewport: seen })
  expect([at(456), at(470), at(500), at(520)]).toEqual([0, 14, 44, 64])
  expect([at(456, 1.5), at(470, 0.5), at(480.3, 0.5)]).toEqual([22, 0, 3])
  // The phone itself pushes the page up for a line that is behind it.
  expect(at(560)).toBe(0)
  seen.offsetTop = 60
  expect(at(520)).toBe(4)
  // On a phone on its side the line itself stays below the head of the page.
  Object.assign(seen, { offsetTop: 0, height: 193 })
  expect([at(187), at(187, 1.25), at(140, 1.25)]).toEqual([38, 42, 0])
  // Nothing moves if the choices couldn't be read anyway.
  expect(at(187, 1.5)).toBe(0)
  Object.assign(seen, { offsetTop: 100, height: 150 })
  expect([at(240, 1.5), at(240, 2)]).toEqual([56, 0])
  // The bar of a browser hides nothing of it, and there is none on a computer.
  Object.assign(seen, { offsetTop: 0, height: 740 })
  expect(at(730)).toBe(0)
  vi.stubGlobal('window', {})
  expect(at(790)).toBe(0)
})
