import { expect, test } from 'vitest'
import { copied, paste, readPasted } from './clipboard'
import { pageWith, seen } from './forTests'

const pasted = (page: ReturnType<typeof pageWith>, text: string) =>
  seen(page.apply(paste(page, text)))

test('reads the boxes of other apps', () => {
  const kinds = [
    '[ ] milk',
    '[] milk',
    '- [ ] milk',
    '* [x] milk',
    '- [X] milk',
    '☐ milk',
    '☑ milk',
    '• ☑ milk',
    '- milk',
    '# milk',
    '[1] milk',
  ].map((line) => readPasted(line)[0])
  expect(kinds).toEqual([
    { kind: 'open', text: 'milk' },
    { kind: 'open', text: 'milk' },
    { kind: 'open', text: 'milk' },
    { kind: 'ticked', text: 'milk' },
    { kind: 'ticked', text: 'milk' },
    { kind: 'open', text: 'milk' },
    { kind: 'ticked', text: 'milk' },
    { kind: 'ticked', text: 'milk' },
    { kind: 'plain', text: '- milk' },
    { kind: 'heading', text: 'milk' },
    { kind: 'plain', text: '[1] milk' },
  ])
})

test('takes the lines of any computer, without the empty ones at the end', () => {
  expect(readPasted('a\r\n\r\n  b\tc\r\n\r\n').map(({ text }) => text)).toEqual(
    ['a', '', 'b c'],
  )
})

test('leaves nothing where a picture was among the words', () => {
  expect(readPasted('a \ufffc b\n\ufffc').map(({ text }) => text)).toEqual([
    'a b',
  ])
})

test('puts words in at the pen', () => {
  expect(pasted(pageWith('☐ mi|', '☐ '), 'lk')).toEqual(['☐ milk|', '☐ '])
  expect(pasted(pageWith('Pat: |home|', ''), '01 555 0142')).toEqual([
    'Pat: 01 555 0142|',
    '',
  ])
  expect(pasted(pageWith('☐ |', '☐ '), '  milk')).toEqual(['☐ milk|', '☐ '])
})

test('makes every line pasted into a list a box', () => {
  expect(
    pasted(pageWith('Shop', '☐ |', '☐ '), '- milk\n\n- eggs\n[x] bread\n'),
  ).toEqual(['Shop', '☐ milk', '☐ eggs', '☑ bread|', '☐ '])
})

test('pastes a whole page on a new one', () => {
  expect(pasted(pageWith('|'), 'Cork\n☐ boots\n☑ cards\n# For Mam')).toEqual([
    'Cork',
    '☐ boots',
    '☑ cards',
    '# For Mam|',
    '',
  ])
  expect(pasted(pageWith('|'), '- [x] boots\ncards')).toEqual([
    '☑ boots',
    'cards|',
    '',
  ])
})

test('goes on with the words after the pen after the last line', () => {
  expect(pasted(pageWith('Leave| at 10', ''), ' on\nSaturday')).toEqual([
    'Leave on',
    'Saturday| at 10',
    '',
  ])
})

test('copies lines the way they are kept, and part of one as words', () => {
  expect(copied(pageWith('Cork', '☐ |boots|', '☐ '))).toBe('boots')
  expect(copied(pageWith('|Cork', '☑ boots', '# For Mam', 'x', '|'))).toBe(
    'Cork\n☑ boots\n# For Mam\nx',
  )
  expect(copied(pageWith('Cork', '☐ bo|ots', '☑ car|ds', '☐ '))).toBe(
    'ots\n☑ car',
  )
})
