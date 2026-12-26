import { afterEach, expect, test, vi } from 'vitest'
import { turnsToBoard } from './turnsToBoard'

const turnsOn = (
  userAgent: string,
  maxTouchPoints: number,
  isReduced = false,
) => {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints })
  vi.stubGlobal('matchMedia', () => ({ matches: isReduced }))
  return turnsToBoard()
}
afterEach(() => vi.unstubAllGlobals())

const safari = 'AppleWebKit/605.1.15 (KHTML, like Gecko)'
const mac = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${safari} Version/26.0 Safari/605.1.15`
const iphone = `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ${safari}`

test('there is no turn on an iPhone or an iPad, in any browser', () => {
  expect(turnsOn(`${iphone} Version/26.0 Mobile/15E148 Safari/604.1`, 5)).toBe(
    false,
  )
  expect(turnsOn(`${iphone} CriOS/150.0 Mobile/15E148 Safari/604.1`, 5)).toBe(
    false,
  )
  // From the Home Screen it leaves out the name of the browser.
  expect(turnsOn(`${iphone} Mobile/15E148`, 5)).toBe(false)
  // An iPad, or an iPhone that asks for the pages of a computer.
  expect(turnsOn(mac, 5)).toBe(false)
})

test('a computer and an Android phone keep it', () => {
  expect(turnsOn(mac, 0)).toBe(true)
  const chrome = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0'
  const android = `Mozilla/5.0 (Linux; Android 15; K) ${chrome} Mobile Safari/537.36`
  expect(turnsOn(android, 5)).toBe(true)
  const windows = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Safari/537.36`
  expect(turnsOn(windows, 10)).toBe(true)
})

test('nor is there one for whoever wants less motion', () => {
  expect(turnsOn(mac, 0, true)).toBe(false)
})
