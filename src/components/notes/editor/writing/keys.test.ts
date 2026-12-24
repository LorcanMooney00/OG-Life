import { undo } from 'prosemirror-history'
import {
  TextSelection,
  type Command,
  type Transaction,
} from 'prosemirror-state'
import { afterEach, expect, test, vi } from 'vitest'
import { after, pageWith, seen, typing } from './forTests'
import { backspace, enter, forwardDelete, type } from './keys'

afterEach(() => void vi.useRealTimers())

test('goes to the line that waits on Return, and adds none', () => {
  const page = after(pageWith('☐ milk|', '☐ '), enter)
  expect(seen(page)).toEqual(['☐ milk', '☐ |'])
  expect(seen(after(page, typing('eggs')))).toEqual(['☐ milk', '☐ eggs|', '☐ '])
})

test('writes what was typed before as if it was typed here', () => {
  const page = {
    state: pageWith('☐ milk', '☐ |'),
    dispatch: (tr: Transaction) => void (page.state = page.state.apply(tr)),
  }
  type(page, 'eggs\nte')
  type(page, 'a\n')
  expect(seen(page.state)).toEqual(['☐ milk', '☐ eggs', '☐ tea', '☐ |'])
})

test('draws the next box, also after one that is ticked', () => {
  expect(seen(after(pageWith('☑ mi|lk', '☐ '), enter))).toEqual([
    '☑ mi',
    '☐ |lk',
    '☐ ',
  ])
})

test('writes on in plain words after a heading', () => {
  expect(seen(after(pageWith('# For| Mam', ''), enter))).toEqual([
    '# For',
    '| Mam',
    '',
  ])
})

test('ends the list on Return in an empty box', () => {
  expect(seen(after(pageWith('☐ milk', '☐ |'), enter))).toEqual(['☐ milk', '|'])
  expect(seen(after(pageWith('☐ milk', '☐ |', '☐ eggs', '☐ '), enter))).toEqual(
    ['☐ milk', '|', '☐ eggs', '☐ '],
  )
})

test('puts an empty line above on Return at the start of a line', () => {
  expect(seen(after(pageWith('☐ milk', '☐ |eggs', '☐ '), enter))).toEqual([
    '☐ milk',
    '☐ ',
    '☐ |eggs',
    '☐ ',
  ])
})

test('leaves a gap on Return in the plain line that waits', () => {
  expect(seen(after(pageWith('Dear Pat', '|'), enter))).toEqual([
    'Dear Pat',
    '',
    '|',
  ])
})

test('replaces what is selected on Return', () => {
  expect(
    seen(after(pageWith('☐ mi|lk', 'eg|gs', '☐ bread', '☐ '), enter)),
  ).toEqual(['☐ mi', '☐ |gs', '☐ bread', '☐ '])
  expect(seen(after(pageWith('☐ milk| and eggs|', '☐ '), enter))).toEqual([
    '☐ milk',
    '☐ |',
  ])
})

test('takes the box away first with Backspace, and then the line', () => {
  const page = after(pageWith('Shop', '☐ |milk', '☐ '), backspace)
  expect(seen(page)).toEqual(['Shop', '|milk', ''])
  expect(seen(after(page, backspace))).toEqual(['Shop|milk', ''])
})

test('keeps the box of the line above when they become one', () => {
  expect(seen(after(pageWith('☑ milk', '| and eggs', ''), backspace))).toEqual([
    '☑ milk| and eggs',
    '☐ ',
  ])
})

test('goes up from the line that waits, and leaves it where it is', () => {
  expect(seen(after(pageWith('☐ milk', '|'), backspace))).toEqual([
    '☐ milk|',
    '',
  ])
  // Back from a gap, the gap goes.
  expect(seen(after(pageWith('milk', '', '|'), backspace))).toEqual([
    'milk',
    '|',
  ])
})

test('has one empty line again when the last words are rubbed out', () => {
  const rubOut: Command = ({ tr, selection: { from } }, dispatch) => {
    dispatch?.(tr.delete(from - 1, from))
    return true
  }
  const page = after(pageWith('☐ milk', '|'), typing('x'))
  expect(seen(page)).toEqual(['☐ milk', 'x|', ''])
  expect(seen(after(page, rubOut))).toEqual(['☐ milk', '|'])
  expect(seen(after(pageWith('|'), typing('x'), rubOut))).toEqual(['|'])
})

test('does nothing with Backspace at the top', () => {
  expect(seen(after(pageWith('|milk', ''), backspace))).toEqual(['|milk', ''])
})

test('brings the next line up with Delete', () => {
  expect(
    seen(after(pageWith('milk|', '☐  and eggs', '☐ '), forwardDelete)),
  ).toEqual(['milk| and eggs', ''])
  expect(
    seen(after(pageWith('a', '|', '☐ eggs', '☐ '), forwardDelete)),
  ).toEqual(['a', '☐ |eggs', '☐ '])
  expect(seen(after(pageWith('☐ milk|', '☐ '), forwardDelete))).toEqual([
    '☐ milk|',
    '☐ ',
  ])
})

test('rubs out across lines', () => {
  expect(
    seen(after(pageWith('Shop', '☐ mi|lk', 'eg|gs', ''), backspace)),
  ).toEqual(['Shop', '☐ mi|gs', '☐ '])
  // All of it leaves a page as it was when it was new.
  expect(seen(after(pageWith('|Shop', '☐ milk', '☐ |'), backspace))).toEqual([
    '|',
  ])
})

test('undoes each line on its own, with the pen where it was', () => {
  const page = after(
    pageWith('|'),
    typing('Shop'),
    enter,
    typing('milk'),
    enter,
    typing('eggs'),
  )
  expect(seen(page)).toEqual(['Shop', 'milk', 'eggs|', ''])
  expect(seen(after(page, undo))).toEqual(['Shop', 'milk', '|'])
  expect(seen(after(page, undo, undo))).toEqual(['Shop', '|'])
  expect(seen(after(page, undo, undo, undo))).toEqual(['|'])
})

/** A moment without writing, so that what follows is undone on its own. */
const pause: Command = () => !!vi.advanceTimersByTime(1000)

test.each([
  ['at one go', []],
  ['with pauses', [pause]],
])('brings the last lines back as what they were, rubbed out %s', (_, rest) => {
  vi.useFakeTimers()
  /** Backspace, where the browser takes away the letters. */
  const rubOut: Command = (state, dispatch) => {
    if (backspace(state, dispatch)) return true
    const { from } = state.selection
    dispatch?.(state.tr.delete(from - 1, from))
    return true
  }
  const page = pageWith('Cork', '# For Mam', '☐ pie', '☑ tea|', '☐ ')
  const bare = after(
    page,
    ...Array(18)
      .fill([...rest, rubOut])
      .flat(),
  )
  expect(seen(bare)).toEqual(['Cork', '|'])
  const back = after(bare, ...Array(18).fill(undo))
  expect(seen(back)).toEqual(seen(page))
})

test('undoes to the end when a gap was closed after the last words', () => {
  vi.useFakeTimers()
  const up: Command = ({ doc, tr }, dispatch) => {
    const above = doc.content.size - 3
    dispatch?.(tr.setSelection(TextSelection.create(doc, above)))
    return true
  }
  const start = pageWith('milk|', '')
  const page = after(start, typing('y'), pause, enter, enter, pause, up)
  expect(seen(page)).toEqual(['milky', '|', ''])
  const closed = after(page, backspace, pause, typing(' tea'))
  expect(seen(closed)).toEqual(['milky tea|', ''])
  expect(seen(after(closed, ...Array(9).fill(undo)))).toEqual(seen(start))
})
