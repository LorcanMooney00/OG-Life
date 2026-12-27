import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createHeld } from '../../guest/held'
import type { Store } from './device'
import { createPages } from './pages'
import { createNotes } from './store'

const DAY = 86_400_000
let rows: Map<string, string>
const store: Store = {
  get length() {
    return rows.size
  },
  key: (i) => [...rows.keys()][i] ?? null,
  getItem: (key) => rows.get(key) ?? null,
  setItem: (key, value) => void rows.set(key, value),
  removeItem: (key) => void rows.delete(key),
}

/** The Notes book of a guest, as it is after a new start. */
function open() {
  const pages = createPages('guest-1', store)
  const outbox = createHeld('guest-1', store)
  const push = vi.spyOn(outbox, 'push')
  const book = createNotes(pages, outbox)
  book.receive([], [], '0')
  return { ...book, push }
}
const bodies = (pages: { body: string }[]) => pages.map(({ body }) => body)

beforeEach(() => {
  vi.useFakeTimers()
  rows = new Map()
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
