import { TextSelection, type EditorState } from 'prosemirror-state'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { News } from '../../../../lib/notes/note'
import { newPage } from '../../../../lib/notes/saving/draft'
import { newsAfter, stillNews } from '../../../../lib/notes/saving/news'
import { after, open, pageWith, seen, typing } from './forTests'
import { enter } from './keys'
import { news } from './news'
import { bodyIn } from './schema'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

/** A page that is open here while Sam writes on it. What is news is kept as in the book. */
function openWithSam(...lines: string[]) {
  const state = pageWith(...lines)
  const noteOf = (body: string) => ({ ...newPage('cork', 'alex', ''), body })
  let note = noteOf(bodyIn(state.doc))
  let told: News | undefined
  const { page, book } = open(
    state,
    (body) => {
      const was = note
      note = noteOf(body)
      told = told && newsAfter(told, was, note)
    },
    () => ({ by: told?.by, was: told?.was ?? undefined }),
  )
  function sam(...lines: string[]) {
    const { body } = note
    note = noteOf(lines.join('\n'))
    told = stillNews(told ?? { by: 'Sam', was: body }, note)
    book.received(note.body)
  }
  /** As when the phone is put away and taken out again. */
  const read = () => void (told = undefined)
  return { page, sam, read }
}

/** The lines with a mark, and those that are crossed out. */
function marksOn(state: EditorState) {
  const { by, marked, gone } = news.getState(state)!
  return {
    by,
    marked: marked.map((pos) => state.doc.nodeAt(pos)!.textContent).sort(),
    gone: gone.map(({ line }) => line.text),
  }
}

/** What each crossed-out line stands above. */
const below = (state: EditorState) =>
  news
    .getState(state)!
    .gone.map(({ pos }) => state.doc.nodeAt(pos)!.textContent)

test('marks what someone else did, and not what is written here', () => {
  const { page, sam } = openWithSam('Shop', '☐ milk', '☐ tea', '☐ |')
  typing('mine')(page.state, page.dispatch)
  sam('Shop', '☐ oat milk', '☐ mine', '☐ jam')
  expect(marksOn(page.state)).toEqual({
    by: 'Sam',
    marked: ['jam', 'oat milk'],
    gone: ['tea'],
  })
})

test('lets the marks follow their lines', () => {
  const { page, sam } = openWithSam('Shop|', '☐ milk', '☐ ')
  sam('Shop', '☐ milk', '☐ jam')
  page.state = after(page.state, enter, typing('for Sunday'))
  expect(marksOn(page.state).marked).toEqual(['jam'])
})

test('tells nothing of a line that they only began', () => {
  const { page, sam } = openWithSam('Films', '☐ Aftersun|', '☐ ')
  sam('Films', '☐ Aftersun', '☐ P')
  sam('Films', '☐ Aftersun', '☐ Perfect Days')
  expect(marksOn(page.state)).toMatchObject({
    marked: ['Perfect Days'],
    gone: [],
  })
})

test('crosses out what was known, and not what was left of it on the way', () => {
  const { page, sam } = openWithSam('Films|', '☐ Aftersun', '☐ ')
  sam('Films', '☐ Aft')
  sam('Films', '☐ A')
  sam('Films', '☐ Dune')
  expect(marksOn(page.state)).toMatchObject({
    marked: ['Dune'],
    gone: ['Aftersun'],
  })
  expect(below(page.state)).toEqual(['Dune'])
})

test('leaves what is crossed out where it stands', () => {
  const { page, sam } = openWithSam('Films', '☐ Aftersun', '☐ |')
  sam('Films', '☐ one', '☐ two', '☐ three')
  expect(below(page.state)).toEqual(['one'])
  const { doc, tr } = page.state
  const endOfOne = TextSelection.create(doc, doc.child(0).nodeSize + 4)
  page.dispatch(tr.setSelection(endOfOne))
  enter(page.state, page.dispatch)
  sam('Films', '☐ one', '☐ ', '☐ two', '☐ three', '☐ four')
  expect(below(page.state)).toEqual(['one'])
})

test('puts a new line right under the one it was begun from', () => {
  const { page, sam } = openWithSam('Films|', '☐ Aftersun', '☐ Dune', '☐ ')
  sam('Films', '☐ Dune')
  page.state = after(page.state, enter, typing('to watch'))
  expect(seen(page.state)).toEqual(['Films', 'to watch|', '☐ Dune', '☐ '])
  expect(below(page.state)).toEqual(['Dune'])
})

test('leaves the marks of what has been read since', () => {
  const { page, sam, read } = openWithSam(
    'Films|',
    '☐ Aftersun',
    '☐ Dune',
    '☐ ',
  )
  sam('Films', '☐ Dune', '☐ Jaws')
  read()
  sam('Films', '☐ Dune', '☐ Jaws', '☐ Up')
  expect(marksOn(page.state)).toMatchObject({
    marked: ['Jaws', 'Up'],
    gone: ['Aftersun'],
  })
})

test('crosses nothing out that they have put back', () => {
  const { page, sam } = openWithSam('Films|', '☐ Aftersun', '☐ Dune', '☐ ')
  sam('Films', '☐ Dune')
  expect(marksOn(page.state).gone).toEqual(['Aftersun'])
  sam('Films', '☐ Dune', '☐ Aftersun')
  expect(marksOn(page.state).gone).toEqual([])
})

test('crosses out what was written here on a line of theirs', () => {
  const { page, sam } = openWithSam('Shop', '☐ milk|', '☐ ')
  sam('Shop', '☐ jam', '☐ milk')
  const { tr } = page.state
  page.dispatch(tr.insertText(' for scones', 10))
  sam('Shop', '☐ milk')
  expect(marksOn(page.state)).toMatchObject({
    marked: [],
    gone: ['jam for scones'],
  })
})

test('takes no half word that is written here for one that they rubbed out', () => {
  const { page, sam } = openWithSam('Shop', '☐ tea', '☐ m|')
  page.composing = true
  sam('Shop', '☐ jam', '☐ tea', '☐ m')
  typing('ilk')(page.state, page.dispatch)
  page.composing = false
  vi.advanceTimersByTime(1000)
  expect(marksOn(page.state)).toMatchObject({ marked: ['jam'], gone: [] })
})

test('leaves the empty line under the pen without a mark', () => {
  const { page, sam } = openWithSam('Shop', '☐ mi|lk', '☐ tea', '☐ ')
  sam('Shop', '☐ oat milk', '☐ tea')
  sam('Shop', '☐ tea')
  expect(marksOn(page.state)).toMatchObject({ marked: [], gone: ['milk'] })
})
