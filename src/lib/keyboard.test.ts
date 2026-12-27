import { afterEach, expect, it, vi } from 'vitest'
import { isAboveKeyboard } from './keyboard'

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
