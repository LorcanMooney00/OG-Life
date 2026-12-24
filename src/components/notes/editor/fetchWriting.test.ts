import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const reload = vi.fn()
const site = vi.fn<() => Promise<unknown>>()

beforeEach(() => {
  vi.useFakeTimers()
  const kept = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  })
  vi.stubGlobal('location', { reload })
  vi.stubGlobal('fetch', site.mockResolvedValue('the app'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

/** The app as it starts, with the file there or not. */
async function start(isThere: boolean) {
  vi.resetModules()
  const fetched = vi.fn(() => {
    if (!isThere) throw new Error('404')
    return { openPage: 'here' }
  })
  vi.doMock('./writing/openPage', fetched)
  return { ...(await import('./fetchWriting')), fetched }
}

test('loads the app again when an update took the file away', async () => {
  const { fetchWriting } = await start(false)
  await expect(fetchWriting()).resolves.toBeUndefined()
  expect(reload).toHaveBeenCalledTimes(1)

  const again = await start(true)
  await expect(again.fetchWriting()).resolves.toHaveProperty('openPage')
  // The next update can do the same.
  await (await start(false)).fetchWriting()
  expect(reload).toHaveBeenCalledTimes(2)
})

test('does so only once if that is no help', async () => {
  await (await start(false)).fetchWriting()
  const again = await start(false)
  await expect(again.fetchWriting()).resolves.toBeNull()
  await expect(again.fetchWriting()).resolves.toBeNull()
  expect(reload).toHaveBeenCalledTimes(1)
})

test('does not when there is nothing to load it from', async () => {
  site.mockRejectedValue(new TypeError('no connection'))
  const { fetchWriting } = await start(false)
  await expect(fetchWriting()).resolves.toBeNull()
  expect(reload).not.toHaveBeenCalled()
})

test('is there before it is asked for', async () => {
  vi.stubGlobal('navigator', { serviceWorker: { controller: {} } })
  const { fetchWritingSoon, fetched } = await start(true)
  fetchWritingSoon()
  await vi.advanceTimersByTimeAsync(500)
  expect(fetched).toHaveBeenCalled()
})

test('lets the book open first without a copy on this device', async () => {
  vi.stubGlobal('navigator', {})
  const { fetchWritingSoon, fetched } = await start(true)
  fetchWritingSoon()
  await vi.advanceTimersByTimeAsync(3000)
  expect(fetched).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(3000)
  expect(fetched).toHaveBeenCalled()
})

test('is left alone when it can’t be had before that', async () => {
  vi.stubGlobal('navigator', { serviceWorker: { controller: {} } })
  const { fetchWritingSoon } = await start(false)
  fetchWritingSoon()
  await vi.advanceTimersByTimeAsync(10_000)
  expect(reload).not.toHaveBeenCalled()
})
