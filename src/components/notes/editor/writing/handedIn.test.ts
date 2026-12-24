import { undo } from 'prosemirror-history'
import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { expect, test } from 'vitest'
import { LONGEST } from '../../../../lib/notes/lines'
import { open, pageWith, seen } from './forTests'
import { empty, handIn } from './handedIn'
import { markNews, news } from './news'

/** A phone's keyboard empties what is selected, and hands in these lines for it. */
function handedIn(state: EditorState, text: string, isEmptied = true) {
  const { page } = open(state)
  const view = page as unknown as EditorView
  if (isEmptied) empty(view)
  handIn(view, text)
  return page
}

test('puts plain lines back into their own, and no empty ones between', () => {
  const lines = ['Hall', 'Walking |boots', 'Old coats', 'New bulb| for Pat', '']
  const page = handedIn(pageWith(...lines), 'BOOTS\n\nOLD COATS\n\nNEW BULB')
  const capitals = ['Hall', 'Walking |BOOTS', 'OLD COATS', 'NEW BULB| for Pat']
  expect(seen(page.state)).toEqual([...capitals, ''])
  // The same words are selected, so it can be done once more, and undone.
  const again = handedIn(page.state, 'Boots\n\nOld Coats\n\nNew Bulb').state
  expect(seen(again)).toEqual([
    'Hall',
    'Walking |Boots',
    'Old Coats',
    'New Bulb| for Pat',
    '',
  ])
  undo(page.state, page.dispatch)
  expect(seen(page.state)).toEqual(lines)
})

test('leaves a plain line among boxes without one', () => {
  const page = pageWith('☐ |boots', 'old coats', '☐ bulb|', '☐ ')
  const { state } = handedIn(page, 'BOOTS\n\nOLD COATS\n\n\ufffc\nBULB')
  expect(seen(state)).toEqual(['☐ |BOOTS', 'OLD COATS', '☐ BULB|', '☐ '])
})

test('leaves ticks, headings and empty lines what they are', () => {
  const { state } = handedIn(
    pageWith('☑ |boots', '☑ coats', '', '# Stairs', '☐ ring Pat', '☐ |'),
    'Boots\n\n\ufffc\nCoats\n\n\n\nStairs\n\n\ufffc\nRing Pat\n\n\ufffc\n',
  )
  expect(seen(state)).toEqual([
    '☑ |Boots',
    '☑ Coats',
    '',
    '# Stairs',
    '☐ Ring Pat',
    '☐ |',
  ])
})

test('takes the place of what was selected if there are more or fewer lines', () => {
  const lines = ['Hall', '☐ |boots', '☑ coats|', '☐ ']
  const page = handedIn(
    pageWith(...lines),
    'boots\n\n\ufffc\nold\n\n\ufffc\ncoats',
  )
  expect(seen(page.state)).toEqual([
    'Hall',
    '☐ boots',
    '☐ old',
    '☐ coats|',
    '☐ ',
  ])
  undo(page.state, page.dispatch)
  expect(seen(page.state)).toEqual(lines)
  const other = handedIn(pageWith('☐ |a', '☐ b|', '☐ '), '[x] milk\n- [ ] tea')
  expect(seen(other.state)).toEqual(['☑ milk', '☐ tea|', '☐ '])
})

test('does the same when nothing was emptied first', () => {
  const page = pageWith('☑ |a', 'b|', '')
  expect(seen(handedIn(page, 'A\n\nB', false).state)).toEqual([
    '☑ |A',
    'B|',
    '',
  ])
})

test('passes over a line that is crossed out, which a phone reads as well', () => {
  const state = pageWith('☐ |boots', '☑ coats|', '☐ ')
  const gone = [{ line: { kind: 'open' as const, text: 'tent' }, before: 1 }]
  const { tr } = state
  const page = state.apply(markNews(tr, { marked: [1], gone }, 'Sam'))
  const now = handedIn(page, 'BOOTS\n\n\ufffc\nTENT\n\n\ufffc\nCOATS').state
  expect(seen(now)).toEqual(['☐ |BOOTS', '☑ COATS|', '☐ '])
  expect(news.getState(now)).toEqual(news.getState(page))
})

test('leaves the lines alone when what comes for them doesn’t fit', () => {
  const lines = ['a'.repeat(LONGEST - 10), '☐ |boots', '☑ coats|', '☐ ']
  const { state } = handedIn(pageWith(...lines), 'Boots, both\n\n\ufffc\nCoats')
  expect(seen(state)).toEqual(lines)
})
