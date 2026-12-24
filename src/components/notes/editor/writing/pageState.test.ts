import { undo } from 'prosemirror-history'
import { expect, test } from 'vitest'
import { paste } from './clipboard'
import { after, pageWith, seen, typing } from './forTests'
import { enter } from './keys'
import { asLeft, newPage } from './pageState'
import { bodyIn } from './schema'

test('comes back without the gap at its end, and can still be undone', () => {
  const left = after(
    pageWith('Shop', '☐ |'),
    typing('milk'),
    enter,
    enter,
    enter,
    enter,
  )
  expect(seen(left)).toEqual(['Shop', '☐ milk', '', '', '|'])
  const back = asLeft(left)
  expect(seen(back)).toEqual(['|Shop', '☐ milk', '☐ '])
  expect(bodyIn(after(back, undo, undo).doc)).toBe('Shop')
})

test('holds 20,000 letters, and lets some out again when it is full', () => {
  const full = newPage('x'.repeat(19_999))
  const more = after(full, typing('y'))
  expect(bodyIn(more.doc)).toHaveLength(20_000)
  expect(bodyIn(after(more, typing('z')).doc)).toHaveLength(20_000)
  expect(more.apply(paste(more, 'one\ntwo')).doc.eq(more.doc)).toBe(true)
  expect(bodyIn(after(more, undo).doc)).toHaveLength(19_999)
  // What someone else wrote is on the page already, whatever its length.
  const theirs = more.tr.insertText('from Sam').setMeta('addToHistory', false)
  expect(bodyIn(more.apply(theirs).doc)).toHaveLength(20_008)
})
