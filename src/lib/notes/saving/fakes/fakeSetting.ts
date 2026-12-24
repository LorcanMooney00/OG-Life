import { afterEach, beforeEach, vi } from 'vitest'
import { rememberWriters } from '../writers'
import { openApp } from './fakeApp'
import type { Fate, Network } from './fakeClient'
import { fakeServer, type FakeServer } from './fakeServer'

export const [alex, sam] = ['alex', 'sam']
rememberWriters([
  { id: alex, name: 'Alex' },
  { id: sam, name: 'Sam' },
])
export const wait = (seconds: number) =>
  vi.advanceTimersByTimeAsync(seconds * 1000)

export let server: FakeServer
/** What was asked of the server, in order. */
export const asked: string[] = []
/** For tests of the saving: each begins in the morning, with nothing on the server. */
beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-24T09:00:00Z') })
  server = fakeServer()
  asked.length = 0
})
afterEach(() => void vi.useRealTimers())

/** The app of Alex, which has asked for the pages already. */
export function open(network: Partial<Network> = {}) {
  const app = openApp(server, alex, {
    ...network,
    fate(request, id) {
      asked.push(request)
      return network.fate?.(request, id) ?? 'ok'
    },
  })
  app.refresh()
  return app
}
/** The first request of this name goes this way, and the others arrive. */
export function once(name: string, fate: Fate) {
  let isDone = false
  return (request: string): Fate => {
    if (isDone || request !== name) return 'ok'
    isDone = true
    return fate
  }
}
/** Something the other person does just before the first request of this name. */
export function meanwhile(name: string, act: () => void) {
  let isDone = false
  return (request: string) => {
    if (isDone || request !== name) return
    isDone = true
    act()
  }
}
