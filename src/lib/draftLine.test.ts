import { expect, it } from 'vitest'
import { draftLine } from './draftLine'

const monday = '2026-12-21'
const next = '2026-12-28'
const later = '2027-01-04'

it('keeps the words for now, whatever day it is', () => {
  expect(draftLine({}, 'week', monday, monday)).toBe('week now')
  expect(draftLine({}, 'week', next, next)).toBe('week now')
})

it('keeps what is begun for a later page until that page has come', () => {
  const line = draftLine({}, 'week', next, monday)
  const drafts = { [line]: { text: 'Return the bo' } }
  expect(draftLine(drafts, 'week', monday, monday)).toBe('week now')
  expect(draftLine(drafts, 'week', next, next)).toBe(line)
  // Nobody may have looked that week, or finished it.
  expect(draftLine(drafts, 'week', later, later)).toBe(line)
  expect(draftLine(drafts, 'goals week', later, later)).toBe('goals week now')
})

it('makes room for the others when it is written or rubbed out', () => {
  const first = { 'week for 2026-12-28': { text: 'Return the bo' } }
  const both = { ...first, 'week for 2027-01-04': { text: 'Sew the bu' } }
  expect(draftLine(both, 'week', later, later)).toBe('week for 2027-01-04')
  const one = { ...first, 'week for 2027-01-04': { text: ' ' } }
  expect(draftLine(one, 'week', later, later)).toBe('week for 2026-12-28')
  const none = { 'week for 2026-12-28': undefined }
  expect(draftLine(none, 'week', later, later)).toBe('week now')
})

it('leaves what is begun on a page that is over where it is', () => {
  const line = draftLine({}, 'goals day', '2026-12-20', monday)
  const drafts = { [line]: { text: 'Went for a ru' } }
  expect(draftLine(drafts, 'goals day', monday, monday)).toBe('goals day now')
  expect(draftLine(drafts, 'goals day', '2026-12-20', next)).toBe(line)
})
