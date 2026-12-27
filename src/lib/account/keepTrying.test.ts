import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keepTrying } from './keepTrying'

const attempt = vi.fn(async () => {})
let page: { hidden: boolean }
let app: EventTarget
let end: () => void

beforeEach(() => {
  vi.useFakeTimers()
  page = { hidden: false }
  app = new EventTarget()
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', app)
  end = keepTrying(attempt)
})
afterEach(() => {
  end()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  attempt.mockReset()
})

const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000)
const tell = (sign: string) => app.dispatchEvent(new Event(sign))
const leave = () => {
  page.hidden = true
  tell('visibilitychange')
}
/** As a browser tells it, in two ways at once. */
const comeBack = () => {
  page.hidden = false
  tell('visibilitychange')
  tell('focus')
}

test('tries every ten seconds while the page is in sight', async () => {
  await wait(9)
  expect(attempt).not.toHaveBeenCalled()
  await wait(1)
  expect(attempt).toHaveBeenCalledTimes(1)
  await wait(20)
  expect(attempt).toHaveBeenCalledTimes(3)
})

test('waits while the page is out of sight, and tries once at every return', async () => {
  leave()
  await wait(3600)
  expect(attempt).not.toHaveBeenCalled()
  comeBack()
  await wait(1)
  expect(attempt).toHaveBeenCalledTimes(1)
  await wait(10)
  expect(attempt).toHaveBeenCalledTimes(2)
})

test('doesn’t miss somebody who is back right after a try', async () => {
  await wait(10)
  leave()
  await wait(0.5)
  comeBack()
  await wait(1)
  expect(attempt).toHaveBeenCalledTimes(1)
  await wait(1)
  expect(attempt).toHaveBeenCalledTimes(2)
})

test('rests after ten minutes, until there is a sign of somebody', async () => {
  await wait(700)
  const tries = attempt.mock.calls.length
  expect(tries).toBe(60)
  await wait(3600)
  expect(attempt).toHaveBeenCalledTimes(tries)
  tell('pointerdown')
  await wait(11)
  expect(attempt).toHaveBeenCalledTimes(tries + 2)
})

test('never tries twice at once, and goes on after one that failed', async () => {
  let fail = () => {}
  attempt.mockImplementationOnce(
    () => new Promise((_, reject) => (fail = () => reject(new Error('no')))),
  )
  await wait(10)
  comeBack()
  await wait(60)
  expect(attempt).toHaveBeenCalledTimes(1)
  fail()
  await wait(10)
  expect(attempt).toHaveBeenCalledTimes(2)
})

test('is over when it is ended, also in the middle of a try', async () => {
  attempt.mockImplementationOnce(async () => end())
  await wait(10)
  comeBack()
  await wait(3600)
  expect(attempt).toHaveBeenCalledTimes(1)
})
