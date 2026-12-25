import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createOutbox,
  describeChange,
  isPermanent,
  minimalChange,
  type Change,
} from './outbox'
import type { ShoppingItem } from '../types'
import { newGoal, tick, without } from './goals'

const item = (id: string, name = id, purchased = false): ShoppingItem => ({
  id,
  name,
  quantity: '1',
  purchased,
  sortOrder: 1,
  createdAt: '2026-01-01T00:00:00Z',
})
const add = (id: string): Change => ({
  kind: 'shopping',
  prev: [],
  next: [item(id)],
})
const idOf = (change: Change) =>
  change.kind === 'note' ? change.page.id : change.next[0].id

class MemoryStorage {
  rows = new Map<string, string>()
  full = false
  get length() {
    return this.rows.size
  }
  key(i: number) {
    return [...this.rows.keys()][i] ?? null
  }
  getItem(key: string) {
    return this.rows.get(key) ?? null
  }
  setItem(key: string, value: string) {
    if (this.full) throw new Error('QuotaExceededError')
    this.rows.set(key, value)
  }
  removeItem(key: string) {
    this.rows.delete(key)
  }
}

const network = () => Object.assign(new TypeError('Failed to fetch'))
const server = (code: string) => ({ code, message: 'no' })

describe('outbox', () => {
  let store: MemoryStorage
  beforeEach(() => {
    vi.useFakeTimers()
    // The tries are spread out by chance, and one could fall into what a test times.
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    store = new MemoryStorage()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('sends changes one at a time, in the order they were made', async () => {
    const sent: string[] = []
    let active = 0
    const box = createOutbox({
      prefix: 'q:',
      store,
      async send(change) {
        expect(++active).toBe(1)
        await Promise.resolve()
        sent.push(idOf(change))
        active--
      },
    })
    for (const id of ['a', 'b', 'c']) box.push(add(id))
    await vi.runAllTimersAsync()
    expect(sent).toEqual(['a', 'b', 'c'])
    expect(box.snapshot()).toEqual({
      pending: 0,
      waiting: false,
      rejected: null,
    })
    expect(store.length).toBe(0)
  })

  it('keeps changes while offline and retries without being asked', async () => {
    let online = false
    const sent: string[] = []
    const box = createOutbox({
      prefix: 'q:',
      store,
      async send(change) {
        if (!online) throw network()
        sent.push(idOf(change))
      },
    })
    box.push(add('a'))
    box.push(add('b'))
    await vi.advanceTimersByTimeAsync(0)
    expect(box.snapshot()).toMatchObject({ pending: 2, waiting: true })
    online = true
    await vi.advanceTimersByTimeAsync(60_000)
    expect(sent).toEqual(['a', 'b'])
    expect(box.snapshot()).toMatchObject({ pending: 0, waiting: false })
  })

  it.each([
    ['however long it was gone', 0],
    ['even if the clock was put back', 3_600_000],
  ])('sends soon after the signal is back, %s', async (_, back) => {
    let online = false
    const sent: string[] = []
    const box = createOutbox({
      prefix: 'q:',
      store,
      async send(change) {
        if (!online) throw network()
        sent.push(idOf(change))
      },
    })
    box.push(add('a'))
    // Long enough for the attempts to be minutes apart.
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    void box.flush(true)
    await vi.advanceTimersByTimeAsync(1_000)
    vi.setSystemTime(Date.now() - back)
    online = true
    void box.flush(true)
    await vi.advanceTimersByTimeAsync(1_900)
    expect(sent).toEqual([])
    await vi.advanceTimersByTimeAsync(1_200)
    expect(sent).toEqual(['a'])
    expect(box.snapshot()).toMatchObject({ pending: 0, waiting: false })
  })

  it('tries again soon after a person has done something', async () => {
    let online = false
    const sent: string[] = []
    const box = createOutbox({
      prefix: 'q:',
      store,
      async send(change) {
        if (!online) throw network()
        sent.push(idOf(change))
      },
    })
    box.push(add('a'))
    // Long enough for the attempts to be minutes apart.
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    box.push(add('b'))
    await vi.advanceTimersByTimeAsync(0)
    online = true
    await vi.advanceTimersByTimeAsync(5_000)
    expect(sent).toEqual(['a', 'b'])
  })

  it('pauses when a page that is being left gets no lock', async () => {
    let isLeft = true
    let asked = 0
    const sent: string[] = []
    const box = createOutbox({
      prefix: 'q:',
      store,
      send: async (change) => void sent.push(idOf(change)),
      exclusive(task) {
        // Going round without a pause would never end here either.
        if (++asked > 50) return new Promise(() => {})
        return isLeft ? Promise.reject(new Error('Not active')) : task()
      },
    })
    box.push(add('a'))
    await vi.advanceTimersByTimeAsync(0)
    expect(asked).toBe(1)
    expect(box.snapshot()).toMatchObject({ pending: 1, waiting: true })
    isLeft = false
    await vi.advanceTimersByTimeAsync(5_000)
    expect(sent).toEqual(['a'])
  })

  it('never gives up on a connection failure', async () => {
    const send = vi.fn().mockRejectedValue(network())
    const box = createOutbox({ prefix: 'q:', store, send })
    box.push(add('a'))
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(send.mock.calls.length).toBeGreaterThan(5)
    expect(box.snapshot()).toMatchObject({ pending: 1, rejected: null })
  })

  it('resumes a queue left behind by a previous session', async () => {
    const before = createOutbox({
      prefix: 'q:',
      store,
      send: () => Promise.reject(network()),
    })
    before.push(add('a'))
    await vi.advanceTimersByTimeAsync(0)
    const sent: string[] = []
    const after = createOutbox({
      prefix: 'q:',
      store,
      send: async (change) => void sent.push(idOf(change)),
    })
    after.sync()
    expect(after.snapshot().pending).toBe(1)
    await after.flush()
    expect(sent).toEqual(['a'])
  })

  it('has older lists loaded again after what another tab did', () => {
    const box = createOutbox({ prefix: 'q:', store, send: async () => {} })
    const start = box.revision()
    box.sync()
    expect(box.revision()).toBeGreaterThan(start)
  })

  it('drops a refused change, reports it and carries on', async () => {
    const sent: string[] = []
    const box = createOutbox({
      prefix: 'q:',
      store,
      async send(change) {
        if (idOf(change) === 'bad') throw server('23514')
        sent.push(idOf(change))
      },
    })
    const start = box.revision()
    box.push(add('bad'))
    box.push(add('good'))
    await vi.advanceTimersByTimeAsync(0)
    expect(sent).toEqual(['good'])
    expect(box.snapshot()).toMatchObject({ pending: 0, rejected: '“bad”' })
    expect(box.revision()).toBeGreaterThan(start + 2)
    box.dismiss()
    expect(box.snapshot().rejected).toBeNull()
  })

  it('stops an unknown server error from blocking the queue forever', async () => {
    const sent: string[] = []
    const box = createOutbox({
      prefix: 'q:',
      store,
      async send(change) {
        if (idOf(change) === 'bad') throw server('XX000')
        sent.push(idOf(change))
      },
    })
    box.push(add('bad'))
    box.push(add('good'))
    await vi.advanceTimersByTimeAsync(30 * 60_000)
    expect(sent).toEqual(['good'])
    expect(box.snapshot().rejected).toBe('“bad”')
  })

  it('still saves when device storage is full', async () => {
    store.full = true
    const sent: string[] = []
    const box = createOutbox({
      prefix: 'q:',
      store,
      send: async (change) => void sent.push(idOf(change)),
    })
    box.push(add('a'))
    await vi.runAllTimersAsync()
    expect(sent).toEqual(['a'])
    expect(box.snapshot().pending).toBe(0)
  })

  it.each([
    '25006',
    '53100',
    '53300',
    '57014',
    'PGRST003',
    'PGRST303',
    'exceed_egress_quota',
  ])('keeps every change through a day of %s', async (code) => {
    let down = true
    let tries = 0
    const sent: string[] = []
    const box = createOutbox({
      prefix: 'q:',
      store,
      async send(change) {
        tries++
        if (down) throw server(code)
        sent.push(idOf(change))
      },
    })
    for (const id of 'abcdefgh') {
      box.push(add(id))
      await vi.advanceTimersByTimeAsync(200)
    }
    // The app also asks each time it refreshes a list.
    for (let i = 0; i < 180; i++) {
      void box.flush()
      await vi.advanceTimersByTimeAsync(20_000)
    }
    expect(tries).toBeLessThan(25)
    await vi.advanceTimersByTimeAsync(23 * 3600_000)
    expect(box.snapshot()).toMatchObject({ pending: 8, rejected: null })
    down = false
    // Never longer than the longest pause, even if nobody presses anything.
    await vi.advanceTimersByTimeAsync(6 * 60_000)
    expect(sent.join('')).toBe('abcdefgh')
  })

  it('keeps the order when the clock is put back', async () => {
    let online = false
    const sent: string[] = []
    const box = createOutbox({
      prefix: 'q:',
      store,
      async send(change) {
        if (!online) throw network()
        sent.push(idOf(change))
      },
    })
    box.push(add('created'))
    vi.setSystemTime(Date.now() - 3600_000)
    box.push(add('edited'))
    online = true
    await vi.advanceTimersByTimeAsync(2 * 3600_000)
    expect(sent).toEqual(['created', 'edited'])
  })

  it('passes on what the database says, only when it is meant for people', async () => {
    const box = createOutbox({
      prefix: 'q:',
      store,
      async send(change) {
        throw idOf(change) === 'full'
          ? { code: 'P0001', message: 'Your list is full.' }
          : { code: '23514', message: 'violates check constraint' }
      },
    })
    box.push(add('full'))
    await vi.advanceTimersByTimeAsync(0)
    expect(box.snapshot()).toMatchObject({
      rejected: '“full”',
      reason: 'Your list is full.',
    })
    box.push(add('long'))
    await vi.advanceTimersByTimeAsync(0)
    expect(box.snapshot().rejected).toBe('“long”')
    expect(box.snapshot().reason).toBeUndefined()
  })

  it('has a page wait without rows, so older copies of the app drop it', () => {
    const send = () => Promise.reject(network())
    const box = createOutbox({ prefix: 'q:', store, send })
    box.push({ kind: 'note', page: { id: 'a', name: 'Boiler man' } })
    const [kept] = [...store.rows.values()].map((row) => JSON.parse(row))
    expect(Array.isArray(kept.prev) || Array.isArray(kept.next)).toBe(false)
    const other = createOutbox({ prefix: 'q:', store, send })
    expect([other.holds('a'), other.holds('b')]).toEqual([true, false])
  })

  it('ignores entries that belong to another account', async () => {
    store.setItem('q:other:1', JSON.stringify(add('theirs')))
    const send = vi.fn().mockResolvedValue(undefined)
    const box = createOutbox({ prefix: 'q:me:', store, send })
    await box.flush()
    expect(send).not.toHaveBeenCalled()
    box.clear()
    expect(store.length).toBe(1)
  })
})

describe('minimalChange', () => {
  it('keeps only added, edited and removed rows', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((id) => item(id))
    const edited = { ...b, purchased: true }
    const added = item('d')
    expect(minimalChange([a, b, c], [a, edited, added])).toEqual({
      prev: [b, c],
      next: [edited, added],
    })
    expect(minimalChange([a], [{ ...a }])).toBeNull()
  })
  it('notices a page that is ticked or left out, and when nothing came of it', () => {
    const [bins, read] = ['Bins', 'Read'].map((title) =>
      newGoal({
        title,
        creator: 'me',
        kind: 'day',
        start: '2026-12-22',
        repeat: 'daily',
        // As it is once it is loaded.
        hands: {},
      }),
    )
    const day = '2026-12-24'
    for (const next of [tick(bins, day), without(bins, day)])
      expect(minimalChange([bins, read], [next, read])).toEqual({
        prev: [bins],
        next: [next],
      })
    const twice = tick(tick(bins, day), day)
    expect(minimalChange([bins, read], [twice, read])).toBeNull()
  })
})

describe('isPermanent', () => {
  it.each(['23514', '22001', '42501', 'P0001', 'PGRST204'])('%s', (code) =>
    expect(isPermanent(server(code))).toBe(true),
  )
  it.each(['PGRST301', '57014', '53300', ''])('retries %s', (code) =>
    expect(isPermanent(server(code))).toBe(false),
  )
  it('retries a dropped connection', () =>
    expect(isPermanent(network())).toBe(false))
})

it('describes a change in plain words', () => {
  expect(describeChange(add('Milk'))).toBe('“Milk”')
  expect(
    describeChange({ kind: 'note', page: { id: 'a', name: 'Boiler man' } }),
  ).toBe('“Boiler man”')
  expect(
    describeChange({
      kind: 'shopping',
      prev: [item('a', 'Milk'), item('b')],
      next: [],
    }),
  ).toBe('“Milk” and 1 more')
})
