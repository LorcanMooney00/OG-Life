import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseYmd } from './date'
import { goalsOn } from './goals'
import { leaveOldPages, oldPages } from './personalPages'

const id = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const entry = (n: number, text: string, changes = {}) => ({
  id: id(n),
  text,
  start: '2026-12-21',
  repeat: 'once',
  done: [],
  skipped: [],
  ...changes,
})
const list = (goals: unknown[], order = {}) => ({ goals, order })

const kept = new Map<string, string>()
const keep = (book: unknown) => kept.set('og:personal:me', JSON.stringify(book))
const titlesOn = (kind: 'day' | 'week', day: string) =>
  goalsOn(oldPages('me'), kind, parseYmd(day)).map(({ title }) => title)

beforeEach(() => {
  kept.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  })
})

describe('the old Personal book', () => {
  it('comes over with its ticks, for its writer only', () => {
    const stretch = {
      repeat: 'daily',
      until: '2026-12-23',
      done: ['2026-12-21'],
      skipped: ['2026-12-22'],
    }
    const swim = entry(2, 'Swim', { repeat: 'biweekly', done: ['2026-12-21'] })
    keep({ ...list([entry(1, 'Stretch', stretch)]), week: list([swim]) })
    const mine = {
      creator: 'me',
      shared: false,
      start: '2026-12-21',
      alert: null,
    }
    expect(oldPages('me')).toEqual([
      {
        id: id(1),
        title: 'Stretch',
        kind: 'day',
        position: 0,
        ...mine,
        ...stretch,
      },
      {
        ...mine,
        ...{ id: id(2), title: 'Swim', kind: 'week', repeat: 'biweekly' },
        ...{ until: null, position: 0, done: ['2026-12-21'], skipped: [] },
      },
    ])
    expect(oldPages('me')).toEqual(oldPages('me'))
    expect(oldPages('someone else')).toEqual([])
  })

  it('can be from before there were weeks', () => {
    keep(list([entry(1, 'Stretch')]))
    expect(titlesOn('day', '2026-12-21')).toEqual(['Stretch'])
  })

  it('keeps its order, and that of the latest page where they differ', () => {
    const daily = ['A', 'B', 'C', 'D'].map((text, i) =>
      entry(i, text, { repeat: i ? 'daily' : 'once' }),
    )
    keep(
      list(daily, {
        '2026-12-22': [id(1), id(3), id(2)],
        '2026-12-21': [id(3), id(2), id(1), id(0), id(9)],
      }),
    )
    expect(titlesOn('day', '2026-12-21')).toEqual(['B', 'D', 'C', 'A'])
    expect(titlesOn('day', '2026-12-22')).toEqual(['B', 'D', 'C'])
  })

  it('fits what the database takes, without losing a word', () => {
    const long = 'Learn to play the accordion 🪗 '.repeat(20).trim()
    const bad = { id: '1766-8f3a', start: 'soon', until: '', repeat: 'hourly' }
    keep(
      list([
        entry(1, long),
        entry(2, '🪗'.repeat(300)),
        entry(3, '  '),
        entry(4, ' Read ', { ...bad, done: ['2026-12-21', 'x', null] }),
        { text: 'Walk' },
      ]),
    )
    const goals = oldPages('me')
    const titles = goals.map(({ title }) => title)
    expect(titles.slice(0, 3).join(' ')).toBe(long)
    expect(titles.slice(3)).toEqual([
      ...['🪗'.repeat(240), '🪗'.repeat(60)],
      ...['Read', 'Walk'],
    ])
    expect(Math.max(...titles.map((title) => [...title].length))).toBe(240)
    expect(new Set(goals.map(({ id }) => id)).size).toBe(goals.length)
    const once = { repeat: 'once', until: null, skipped: [] }
    expect(goals.at(-2)).toMatchObject({ ...once, done: ['2026-12-21'] })
    expect(goals.at(-1)).toMatchObject({ ...once, done: [] })
    for (const { id, start } of goals)
      expect(id + start).toMatch(
        /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}\d{4}-\d\d-\d\d$/,
      )
  })

  it.each([null, '', '{', 'null', '{"goals":5,"order":{}}'])(
    'has nothing to offer when it is %s',
    (raw) => {
      if (raw !== null) kept.set('og:personal:me', raw)
      expect(oldPages('me')).toEqual([])
    },
  )

  it('is not offered again once it is refused, and stays as it was', () => {
    keep(list([entry(1, 'Stretch')]))
    const before = kept.get('og:personal:me')
    leaveOldPages('me')
    expect(oldPages('me')).toEqual([])
    expect(kept.get('og:personal:me')).toBe(before)
  })
})
