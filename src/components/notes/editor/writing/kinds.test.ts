import { undo, undoDepth } from 'prosemirror-history'
import { expect, test } from 'vitest'
import { after, pageWith, seen, typing } from './forTests'
import { marksHere, tick, toggle, untickAll } from './kinds'

const [box, heading] = [toggle('open'), toggle('heading')]

test('puts a box in front of a line, and takes it away again', () => {
  const page = after(pageWith('Shop', 'mi|lk', ''), box)
  expect(seen(page)).toEqual(['Shop', '☐ mi|lk', '☐ '])
  expect(marksHere(page)).toEqual({ tick: true, heading: false })
  expect(seen(after(page, box))).toEqual(['Shop', 'mi|lk', ''])
})

test('starts a list under the first words of a page', () => {
  expect(seen(after(pageWith('Shop|', ''), box))).toEqual(['Shop', '☐ |'])
  expect(seen(after(pageWith('Shop|', 'for Sunday', ''), box))).toEqual([
    'Shop',
    '☐ |',
    'for Sunday',
    '',
  ])
})

test('starts a list on the first line while it is empty', () => {
  const page = after(pageWith('|'), box)
  expect(seen(page)).toEqual(['☐ |'])
  expect(undoDepth(page)).toBe(0)
  expect(seen(after(page, typing('milk')))).toEqual(['☐ milk|', '☐ '])
})

test('shows a name as a heading, and leaves it one', () => {
  const page = pageWith('Sh|op', '☐ milk', '☐ ')
  expect(marksHere(page)).toEqual({ tick: false, heading: true })
  expect(seen(after(page, heading))).toEqual(seen(page))
})

test('marks several lines at once, but not the first words or a gap', () => {
  const page = after(pageWith('Sh|op', 'milk', '', '☑ eggs|', '☐ '), box)
  expect(seen(page)).toEqual(['Sh|op', '☐ milk', '', '☑ eggs|', '☐ '])
  expect(seen(after(page, box))).toEqual(['Sh|op', 'milk', '', 'eggs|', ''])
})

test('leaves a line alone that is only touched by the end of a selection', () => {
  expect(
    seen(after(pageWith('Shop', '|milk', 'eggs', '|bread', ''), box)),
  ).toEqual(['Shop', '|☐ milk', '☐ eggs', '|bread', ''].map(penInside))
})

/** The pen is always written after the box. */
const penInside = (line: string) => line.replace(/^\|(☐ )/, '$1|')

test('ticks without moving the pen, each tick a step of its own', () => {
  const page = after(
    pageWith('☐ milk', '☐ eggs', '☐ |'),
    typing('bread'),
    tick(0),
    tick(6),
  )
  expect(seen(page)).toEqual(['☑ milk', '☑ eggs', '☐ bread|', '☐ '])
  expect(seen(after(page, undo))).toEqual([
    '☑ milk',
    '☐ eggs',
    '☐ bread|',
    '☐ ',
  ])
  expect(seen(after(page, undo, undo, undo))).toEqual([
    '☐ milk',
    '☐ eggs',
    '☐ |',
  ])
})

test('unticks everything in one step', () => {
  const page = after(pageWith('Cork|', '☑ boots', '☑ cards', '☐ '), untickAll)
  expect(seen(page)).toEqual(['Cork|', '☐ boots', '☐ cards', '☐ '])
  expect(seen(after(page, undo))).toEqual([
    'Cork|',
    '☑ boots',
    '☑ cards',
    '☐ ',
  ])
})

test('keeps what someone chose for the line that waits', () => {
  // Out of the list, and a tick above it doesn't put it back in.
  const page = after(pageWith('☐ milk', '☐ |'), box, tick(0))
  expect(seen(page)).toEqual(['☑ milk', '|'])
})
