import { expect, it, vi } from 'vitest'
import { defaults } from '../../space'
import type { NoteRow } from '../note'
import { moveOldPin } from './oldPin'

const row = (changes: Partial<NoteRow>): NoteRow => ({
  id: 'a',
  created_by: 'alex',
  created_at: '2026-12-01T09:00:00+00:00',
  body: 'milk',
  ...changes,
})
function move(pinnedNote: string | undefined, ...rows: NoteRow[]) {
  const customize = vi.fn()
  const keepAtFront = vi.fn()
  moveOldPin({ ...defaults, pinnedNote }, customize, rows, { keepAtFront })
  return [keepAtFront.mock.calls, customize.mock.calls]
}
const forgotten = [[{ pinnedNote: undefined }]]

it('moves the page that was pinned here to the front, once', () =>
  expect(move('a', row({ front: false }))).toEqual([[['a', true]], forgotten]))

it('waits until the database has a front', () => {
  expect(move('a', row({}))).toEqual([[], []])
  expect(move('a')).toEqual([[], []])
})

it('forgets one that is gone, and does nothing without one', () => {
  expect(move('b', row({ front: false }))).toEqual([[], forgotten])
  expect(move(undefined, row({ front: false }))).toEqual([[], []])
})
