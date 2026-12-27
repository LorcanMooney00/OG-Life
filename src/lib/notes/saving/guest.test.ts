import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createHeld } from '../../guest/held'
import type { Store } from './device'
import { createPages } from './pages'
import { createNotes } from './store'

const DAY = 86_400_000
let rows: Map<string, string>
let isFull: boolean
const store: Store = {
  get length() {
    return rows.size
  },
  key: (i) => [...rows.keys()][i] ?? null,
  getItem: (key) => rows.get(key) ?? null,
  setItem(key, value) {
    if (isFull) throw new Error('QuotaExceededError')
    rows.set(key, value)
  },
  removeItem: (key) => void rows.delete(key),
}

/** The Notes book of a guest, as it is after a new start. */
function open() {
  const pages = createPages('guest-1', store)
  const outbox = createHeld('guest-1', store)
  const push = vi.spyOn(outbox, 'push')
  const book = createNotes(pages, outbox)
  book.receive([], [], '0')
  return { ...book, push, outbox }
}
const bodies = (pages: { body: string }[]) => pages.map(({ body }) => body)

beforeEach(() => {
  vi.useFakeTimers()
  rows = new Map()
  isFull = false
})
afterEach(() => vi.useRealTimers())

it('has the pages of a guest for good, and sends none', () => {
  const book = open()
  book.open('key', '')
  book.write('key', 'Spare key')
  book.keepAtFront('key', true)
  book.leave('key')
  vi.advanceTimersByTime(DAY)
  expect(book.push).not.toHaveBeenCalled()

  for (const now of [book.snapshot(), open().snapshot()])
    expect(now).toMatchObject({
      ready: true,
      notes: [{ body: 'Spare key', front: true, creator: 'guest-1' }],
      unsent: [],
      refused: [],
    })
})

it('keeps what a guest tore out for 30 days, to put back', () => {
  const book = open()
  for (const id of ['a', 'b']) {
    book.write(id, 'Page ' + id)
    book.tearOut(id)
  }
  vi.advanceTimersByTime(29 * DAY)
  const later = open()
  expect(bodies(later.snapshot().torn).sort()).toEqual(['Page a', 'Page b'])
  later.putBack('a')

  vi.advanceTimersByTime(2 * DAY)
  const last = open().snapshot()
  expect(bodies(last.notes)).toEqual(['Page a'])
  expect(last.torn).toEqual([])
  expect([...rows.keys()].filter((key) => key.endsWith(':b'))).toEqual([])
})

it('says so when there is no room for a page, until there is some', () => {
  const book = open()
  isFull = true
  book.write('key', 'Spare key')
  expect(book.snapshot()).toMatchObject({ unsent: ['key'], refused: [] })
  vi.advanceTimersByTime(DAY)
  expect(book.outbox.snapshot()).toMatchObject({
    rejected: '“Spare key”',
    kept: 'key',
  })
  expect(book.push).toHaveBeenCalledOnce()
  // It has been read, and only comes again when more is written.
  book.outbox.dismiss()
  vi.advanceTimersByTime(DAY)
  expect(book.outbox.snapshot().rejected).toBeNull()

  isFull = false
  book.flush()
  expect(book.snapshot().unsent).toEqual([])
  expect(open().snapshot().notes).toMatchObject([{ body: 'Spare key' }])
})
