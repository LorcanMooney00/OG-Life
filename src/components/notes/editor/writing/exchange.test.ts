import { undo, undoDepth } from 'prosemirror-history'
import { TextSelection } from 'prosemirror-state'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { paste } from './clipboard'
import { open, pageWith, seen, typing } from './forTests'
import { enter } from './keys'
import { bodyIn } from './schema'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('takes in what differs and leaves the pen where it is', () => {
  const { page, book, sent } = open(
    pageWith('Shop', '☐ milk', '☐ eg|gs', '☐ tea', '☐ '),
  )
  book.received('Shop\n☑ milk\n☐ jam\n☐ 6 eggs\n☐ bread')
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
  book.received('Shop\n☐ jam\n☐ milk')
  undo(page.state, page.dispatch)
  expect(seen(page.state)).toEqual(['Shop', '☐ jam', '☐ |'])
  expect(sent.at(-1)).toBe('Shop\n☐ jam')
})

test('leaves what came between two lines that are undone', () => {
  const { page, book } = open(pageWith('☐ milk|', '☐ tea', '☐ '))
  enter(page.state, page.dispatch)
  typing('eggs')(page.state, page.dispatch)
  book.received('☐ milk\n☐ jam\n☐ eggs\n☐ tea')
  undo(page.state, page.dispatch)
  undo(page.state, page.dispatch)
  expect(seen(page.state)).toEqual(['☐ milk|', '☐ jam', '☐ tea', '☐ '])
})

test('is not put back by a book that has nothing new to say', () => {
  const { page, book } = open(pageWith('|'))
  book.received('')
  typing('Boo')(page.state, page.dispatch)
  book.received('')
  expect(seen(page.state)).toEqual(['Boo|', ''])
})

test('does not answer to its own words coming back, late or not', () => {
  const { page, book, sent } = open(pageWith('|'))
  typing('mi')(page.state, page.dispatch)
  typing('lk')(page.state, page.dispatch)
  book.received('mi')
  expect(bodyIn(page.state.doc)).toBe('milk')
  book.received('milk')
  // The same words from someone else are a change again.
  book.received('mi')
  expect(bodyIn(page.state.doc)).toBe('mi')
  expect(sent).toEqual(['mi', 'milk'])
})

test('waits for the end of a word, and loses neither side meanwhile', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ mi|', '☐ '))
  page.composing = true
  book.received('Shop\n☐ jam\n☐ mi')
  expect(seen(page.state)).toEqual(['Shop', '☐ mi|', '☐ '])
  // What is sent has the other line, or the book would take it for rubbed out.
  typing('lk')(page.state, page.dispatch)
  expect(sent).toEqual(['Shop\n☐ jam\n☐ milk'])
  book.received('Shop\n☐ jam\n☐ milk')

  page.composing = false
  vi.advanceTimersByTime(1000)
  expect(seen(page.state)).toEqual(['Shop', '☐ jam', '☐ milk|', '☐ '])
  expect(sent).toHaveLength(1)
})

test('keeps a line that waits in a stretch that is taken away', () => {
  const { page, book, sent } = open(pageWith('Shop|', ''))
  page.dispatch(paste(page.state, '\n☐ milk\n☐ tea'))
  page.composing = true
  book.received('Shop\n☐ milk\n☐ jam\n☐ tea')
  undo(page.state, page.dispatch)
  expect(sent.at(-1)).toBe('Shop\n☐ jam')
  page.composing = false
  vi.advanceTimersByTime(1000)
  expect(seen(page.state)).toEqual(['Shop|', '☐ jam', '☐ '])
})

test('keeps a line that is being written on while someone rubs it out', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ mi|', '☐ tea', '☐ '))
  page.composing = true
  book.received('Shop\n☐ tea')
  typing('lk')(page.state, page.dispatch)
  expect(sent.at(-1)).toBe('Shop\n☐ milk\n☐ tea')
  page.composing = false
  vi.advanceTimersByTime(1000)
  expect(seen(page.state)).toEqual(['Shop', '☐ milk|', '☐ tea', '☐ '])
})

test('takes in a second change that comes before the word is finished', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ mi|', '☐ tea', '☐ '))
  page.composing = true
  book.received('Shop\n☐ jam\n☐ mi\n☐ tea')
  typing('l')(page.state, page.dispatch)
  book.received('Shop\n☐ jam\n☐ mil')
  typing('k')(page.state, page.dispatch)
  expect(sent.at(-1)).toBe('Shop\n☐ jam\n☐ milk')
  page.composing = false
  vi.advanceTimersByTime(1000)
  expect(seen(page.state)).toEqual(['Shop', '☐ jam', '☐ milk|', '☐ '])
})

test('leaves the pen where it is when its line is rubbed out', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ mi|lk', '☐ tea', '☐ '))
  book.received('Shop\n☐ oat milk\n☐ tea')
  book.received('Shop\n☐ tea')
  expect(seen(page.state)).toEqual(['Shop', '☐ |', '☐ tea', '☐ '])
  // Only here, or it would come back to whoever rubbed it out.
  expect(sent).toEqual([])
  typing('rice')(page.state, page.dispatch)
  expect(sent).toEqual(['Shop\n☐ rice\n☐ tea'])
})

test('does the same when another line takes its place', () => {
  const { page, book, sent } = open(pageWith('Shop', '☐ milk|', '☐ tea', '☐ '))
  book.received('Shop\n☐ bread\n☐ tea')
  expect(seen(page.state)).toEqual(['Shop', '☐ bread', '☐ |', '☐ tea', '☐ '])
  // More comes in, and a gap that was there is not mistaken for this line.
  book.received('Shop\n☐ bread\n\n☐ tea')
  book.received('Shop\n☐ bread\n\n☐ jam')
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
  book.received('Shop\n☐ tea')
  const { tr } = page.state
  page.dispatch(tr.setSelection(TextSelection.atEnd(tr.doc)))
  expect(seen(page.state)).toEqual(['Shop', '☐ tea', '☐ |'])
  expect(sent).toEqual([])
  expect(undoDepth(page.state)).toBe(0)
})

test('leaves no empty line for someone who only reads', () => {
  const { page, book } = open(pageWith('Shop', '☐ milk|', '☐ tea', '☐ '))
  page.hasFocus = () => false
  book.received('Shop\n☐ tea')
  expect(seen(page.state)).toEqual(['Shop', '☐ |tea', '☐ '])
})
