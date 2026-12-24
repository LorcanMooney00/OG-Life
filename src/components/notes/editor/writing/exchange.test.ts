import { undo, undoDepth } from 'prosemirror-history'
import {
  TextSelection,
  type EditorState,
  type Transaction,
} from 'prosemirror-state'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { paste } from './clipboard'
import { exchangeWith } from './exchange'
import { after, pageWith, seen, typing } from './forTests'
import { enter } from './keys'
import { news } from './news'
import { bodyIn } from './schema'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

/** A page and a book that hears of its changes, as in the app. */
function open(state: EditorState) {
  const sent: string[] = []
  const page = {
    state,
    composing: false,
    hasFocus: () => true,
    dispatch(tr: Transaction) {
      const next = page.state.applyTransaction(tr)
      page.state = next.state
      book.changed(next.transactions)
    },
  }
  const book = exchangeWith(page, (body) => void sent.push(body))
  return { page, book, sent }
}

test('takes in what differs and leaves the pen where it is', () => {
  const { page, book, sent } = open(
    pageWith('Shop', '☐ milk', '☐ eg|gs', '☐ tea', '☐ '),
  )
  book.received('Shop\n☑ milk\n☐ jam\n☐ 6 eggs\n☐ bread', undefined)
  expect(seen(page.state)).toEqual([
    'Shop',
    '☑ milk',
    '☐ jam',
    '☐ 6 eg|gs',
    '☐ bread',
    '☐ ',
  ])
  expect(sent).toEqual([])
  expect(undoDepth(page.state)).toBe(0)
})

test('undoes only what was written here', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ |'))
  typing('milk')(page.state, page.dispatch)
  expect(sent).toEqual(['Shop\n☐ milk'])
  book.received('Shop\n☐ jam\n☐ milk', undefined)
  undo(page.state, page.dispatch)
  expect(seen(page.state)).toEqual(['Shop', '☐ jam', '☐ |'])
  expect(sent.at(-1)).toBe('Shop\n☐ jam')
})

test('is not put back by a book that has nothing new to say', () => {
  const { page, book } = open(pageWith('|'))
  book.received('', undefined)
  typing('Boo')(page.state, page.dispatch)
  book.received('', undefined)
  expect(seen(page.state)).toEqual(['Boo|', ''])
})

test('does not answer to its own words coming back, late or not', () => {
  const { page, book, sent } = open(pageWith('|'))
  typing('mi')(page.state, page.dispatch)
  typing('lk')(page.state, page.dispatch)
  book.received('mi', undefined)
  expect(bodyIn(page.state.doc)).toBe('milk')
  book.received('milk', undefined)
  // The same words from someone else are a change again.
  book.received('mi', undefined)
  expect(bodyIn(page.state.doc)).toBe('mi')
  expect(sent).toEqual(['mi', 'milk'])
})

test('waits for the end of a word, and loses neither side meanwhile', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ mi|', '☐ '))
  page.composing = true
  book.received('Shop\n☐ jam\n☐ mi', undefined)
  expect(seen(page.state)).toEqual(['Shop', '☐ mi|', '☐ '])
  // What is sent has the other line, or the book would take it for rubbed out.
  typing('lk')(page.state, page.dispatch)
  expect(sent).toEqual(['Shop\n☐ jam\n☐ milk'])
  book.received('Shop\n☐ jam\n☐ milk', undefined)

  page.composing = false
  vi.advanceTimersByTime(1000)
  expect(seen(page.state)).toEqual(['Shop', '☐ jam', '☐ milk|', '☐ '])
  expect(sent).toHaveLength(1)
})

test('keeps a line that waits in a stretch that is taken away', () => {
  const { page, book, sent } = open(pageWith('Shop|', ''))
  page.dispatch(paste(page.state, '\n☐ milk\n☐ tea'))
  page.composing = true
  book.received('Shop\n☐ milk\n☐ jam\n☐ tea', undefined)
  undo(page.state, page.dispatch)
  expect(sent.at(-1)).toBe('Shop\n☐ jam')
  page.composing = false
  vi.advanceTimersByTime(1000)
  expect(seen(page.state)).toEqual(['Shop|', '☐ jam', '☐ '])
})

test('keeps a line that is being written on while someone rubs it out', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ mi|', '☐ tea', '☐ '))
  page.composing = true
  book.received('Shop\n☐ tea', undefined)
  typing('lk')(page.state, page.dispatch)
  expect(sent.at(-1)).toBe('Shop\n☐ milk\n☐ tea')
  page.composing = false
  vi.advanceTimersByTime(1000)
  expect(seen(page.state)).toEqual(['Shop', '☐ milk|', '☐ tea', '☐ '])
})

test('takes in a second change that comes before the word is finished', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ mi|', '☐ tea', '☐ '))
  page.composing = true
  book.received('Shop\n☐ jam\n☐ mi\n☐ tea', undefined)
  typing('l')(page.state, page.dispatch)
  book.received('Shop\n☐ jam\n☐ mil', undefined)
  typing('k')(page.state, page.dispatch)
  expect(sent.at(-1)).toBe('Shop\n☐ jam\n☐ milk')
  page.composing = false
  vi.advanceTimersByTime(1000)
  expect(seen(page.state)).toEqual(['Shop', '☐ jam', '☐ milk|', '☐ '])
})

test('leaves the pen where it is when its line is rubbed out', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ mi|lk', '☐ tea', '☐ '))
  book.received('Shop\n☐ oat milk\n☐ tea', 'Sam')
  book.received('Shop\n☐ tea', 'Sam')
  expect(seen(page.state)).toEqual(['Shop', '☐ |', '☐ tea', '☐ '])
  expect(news.getState(page.state)!.marked).toEqual([])
  // Only here, or it would come back to whoever rubbed it out.
  expect(sent).toEqual([])
  typing('rice')(page.state, page.dispatch)
  expect(sent).toEqual(['Shop\n☐ rice\n☐ tea'])
})

test('does the same when another line takes its place', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ milk|', '☐ tea', '☐ '))
  book.received('Shop\n☐ bread\n☐ tea', undefined)
  expect(seen(page.state)).toEqual(['Shop', '☐ bread', '☐ |', '☐ tea', '☐ '])
  // More comes in, and a gap that was there is not mistaken for this line.
  book.received('Shop\n☐ bread\n\n☐ tea', undefined)
  book.received('Shop\n☐ bread\n\n☐ jam', undefined)
  expect(seen(page.state)).toEqual([
    'Shop',
    '☐ bread',
    '☐ |',
    '',
    '☐ jam',
    '☐ ',
  ])
  expect(sent).toEqual([])
})

test('takes the empty line away when the pen leaves it', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ milk|', '☐ tea', '☐ '))
  book.received('Shop\n☐ tea', undefined)
  const { tr } = page.state
  page.dispatch(tr.setSelection(TextSelection.atEnd(tr.doc)))
  expect(seen(page.state)).toEqual(['Shop', '☐ tea', '☐ |'])
  expect(sent).toEqual([])
  expect(undoDepth(page.state)).toBe(0)
})

test('leaves no empty line for someone who only reads', () => {
  const { page, book } = open(pageWith('Shop', '☐ milk|', '☐ tea', '☐ '))
  page.hasFocus = () => false
  book.received('Shop\n☐ tea', undefined)
  expect(seen(page.state)).toEqual(['Shop', '☐ |tea', '☐ '])
})

test('marks what someone else did, and not what is written here', () => {
  const { page, book } = open(pageWith('Shop', '☐ milk', '☐ tea', '☐ |'))
  typing('mine')(page.state, page.dispatch)
  book.received('Shop\n☐ oat milk\n☐ mine\n☐ jam', 'Sam')
  expect(news.getState(page.state)).toEqual({
    by: 'Sam',
    marked: [22, 6],
    gone: [{ line: { kind: 'open', text: 'tea' }, pos: 16 }],
  })
})

test('lets the marks follow their lines', () => {
  const { page, book } = open(pageWith('Shop|', '☐ milk', '☐ '))
  book.received('Shop\n☐ milk\n☐ jam', 'Sam')
  const [jam] = news.getState(page.state)!.marked
  expect(page.state.doc.nodeAt(jam)!.textContent).toBe('jam')
  page.state = after(page.state, enter, typing('for Sunday'))
  const [now] = news.getState(page.state)!.marked
  expect(page.state.doc.nodeAt(now)!.textContent).toBe('jam')
})
