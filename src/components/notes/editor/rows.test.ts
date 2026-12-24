import { expect, test } from 'vitest'
import { marksBetween, pageOf, rowsOf, writtenOn } from './rows'

const none = { marked: [], gone: [] }
const looks = (body: string, penAtEnd = false) =>
  rowsOf(pageOf(body), none, penAtEnd).map(({ look }) => look)

test('has a line waiting at the end, of the same list', () => {
  expect(looks('Cork\n☐ boots')).toEqual([
    { 'data-name': 'true', 'data-count': '1 left' },
    {},
    { 'data-hint': 'Add to the list' },
  ])
  expect(looks('Dear Pat')).toEqual([{}, { 'data-hint': 'Write more' }])
  expect(looks('')).toEqual([{ 'data-hint': 'Write a new note' }])
})

test('writes on that line, and on more of them', () => {
  expect(writtenOn('', 'Shop\n')).toBe('Shop')
  expect(writtenOn('Shop\n☑ milk', 'eggs\ntea')).toBe(
    'Shop\n☑ milk\n☐ eggs\n☐ tea',
  )
})

test('makes the first line a name as soon as the pen is under it', () => {
  expect(looks('Dear Pat', true)[0]).toEqual({ 'data-name': 'true' })
})

test('counts the boxes with words', () => {
  expect(looks('Cork\n☑ boots\n☐ cards\n☐ \n☐ maps')[0]).toMatchObject({
    'data-count': '2 left',
  })
  expect(looks('☑ boots')[0]).toEqual({ 'data-count': 'All ticked' })
  expect(looks('Cork\n☐ \nboots')[0]).toEqual({ 'data-name': 'true' })
})

test('names who wrote after the last of the lines that stand together', () => {
  const was = 'Cork\n☐ boots\n☐ cards\n☐ maps\nLeave at 10'
  const now = 'Cork\n☐ boots\n☐ scissors\n☐ pies\n☐ maps\nLeave at 9'
  const marks = { ...marksBetween(was, now), by: 'Sam' }
  const rows = rowsOf(pageOf(now), marks, false)
  expect(
    rows.map(({ line, gone, look }) => [
      (gone ? 'gone: ' : '') + line.text,
      look['data-news'],
      look['data-by'],
    ]),
  ).toEqual([
    ['Cork', undefined, undefined],
    ['boots', undefined, undefined],
    ['gone: cards', 'on', undefined],
    ['scissors', 'on', undefined],
    ['pies', 'last', 'Sam'],
    ['maps', undefined, undefined],
    ['Leave at 9', 'last', 'Sam'],
    ['', undefined, undefined],
  ])
})
