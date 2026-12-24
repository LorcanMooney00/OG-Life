import { expect, it } from 'vitest'
import { draftLine } from './draftLine'

const monday = '2026-12-21'
const next = '2026-12-28'

it('keeps the words for now, whatever day it is', () => {
  expect(draftLine({}, 'week', monday, monday)).toBe('week now')
  expect(draftLine({}, 'week', next, next)).toBe('week now')
})

it('keeps the words for another page on that page', () => {
  expect(draftLine({}, 'week', next, monday)).toBe('week 2026-12-28')
})

it('shows what was begun for a page once that page has come', () => {
  const drafts = { 'week 2026-12-28': { text: 'Return the bo' } }
  expect(draftLine(drafts, 'week', next, next)).toBe('week 2026-12-28')
  // Written or rubbed out, it makes room for what was there before.
  const done = { 'week 2026-12-28': { text: '' }, 'week 2027-01-04': undefined }
  expect(draftLine(done, 'week', next, next)).toBe('week now')
  expect(draftLine(done, 'week', '2027-01-04', '2027-01-04')).toBe('week now')
})
