import { describe, expect, it } from 'vitest'
import { newGoal, tick, type Goal } from '../goals'
import { albumOf, toKeep } from './album'

const today = new Date(2027, 0, 7, 10) // A Thursday.
const stoneOf = (id?: string | null) => (id === 'me' ? 'emerald' : 'ruby')
const goal = (title: string, changes: Partial<Goal> = {}) =>
  newGoal({
    ...{ id: title, title, creator: 'me', shared: true },
    ...{ kind: 'week', start: '2026-11-30', repeat: 'weekly' },
    ...changes,
  })
const ticked = (goal: Goal, ...days: string[]) =>
  days.reduce((goal, day) => tick(goal, day, 'me'), goal)
const album = (goals: Goal[], now = today) => albumOf(goals, now, stoneOf)

const bins = goal('Bins')
const run = goal('Run', { shared: false })

describe('the picture album', () => {
  it('has a page for each month, and its weeks from the newest back', () => {
    const done = ticked(bins, '2026-11-30', '2026-12-14', '2026-12-28')
    expect(
      album([done]).map(({ month, weeks }) => [
        month,
        weeks.map(({ lake }) => lake.page),
      ]),
    ).toEqual([
      ['2026-11-01', ['2026-11-30']],
      ['2026-12-01', ['2026-12-28', '2026-12-14']],
    ])
  })

  it('has nothing of a week that is not over, or that nothing was done in', () => {
    expect(album([ticked(bins, '2027-01-04')])).toEqual([])
    expect(album([bins])).toEqual([])
    expect(album([])).toEqual([])
  })

  it('has a week of which only the lanterns were lit', () => {
    const beds = goal('Beds', { kind: 'day', repeat: 'daily' })
    const lit = ticked(beds, '2026-12-28')
    const [page] = album([bins, lit])
    expect(page.weeks.map(({ lanterns }) => lanterns.earned)).toEqual([
      expect.closeTo(1 / 7, 9),
    ])
  })

  it('has one’s own picture once its month is over', () => {
    const done = ticked(run, '2026-12-07', '2027-01-04')
    const [page, ...rest] = album([done])
    expect(rest).toEqual([])
    expect([page.month, page.weeks, page.own!.page]).toEqual([
      ...['2026-12-01', []],
      '2026-12-01',
    ])
  })

  it('has one’s own picture on the first, also after only days', () => {
    const start = { kind: 'day', repeat: 'daily', start: '2026-12-29' } as const
    const read = ticked(goal('Read', { ...start, shared: false }), '2026-12-29')
    const [page] = album([read], new Date(2027, 0, 1))
    expect([page.month, page.weeks]).toEqual(['2026-12-01', []])
  })

  it('leaves out a month of which not all goals are loaded any more', () => {
    const days = { kind: 'day', repeat: 'daily', shared: false } as const
    const read = goal('Read', { ...days, start: '2026-01-01' })
    const months = album([ticked(read, '2026-01-30', '2026-02-10')])
    expect(months.map(({ month }) => month)).toEqual(['2026-02-01'])
  })

  it('puts a picture in for good a week after it is over', () => {
    const goals = [ticked(bins, '2026-12-21', '2026-12-28')]
    const keep = toKeep(goals, today, stoneOf, [])
    expect(keep.map(({ kind, page }) => kind + page)).toEqual([
      'week2026-12-21',
    ])
    expect(toKeep(goals, today, stoneOf, keep)).toEqual([])
  })

  it('waits with one’s own until its last week cannot be ticked either', () => {
    // The last week of December goes on until 3 January, and a week more to tick it.
    const goals = [ticked(run, '2026-12-07')]
    const on = (day: number) =>
      toKeep(goals, new Date(2027, 0, day), stoneOf, [])
    expect(on(10)).toEqual([])
    expect(on(11)).toMatchObject([{ kind: 'month', page: '2026-12-01' }])
  })

  it('leaves what was put in as it was, also when its goal is gone', () => {
    const goals = [ticked(bins, '2026-12-21')]
    const kept = toKeep(goals, today, stoneOf, [])
    expect(albumOf([], today, stoneOf, kept)).toEqual(album(goals))
    const more = [...goals, goal('Hoover')]
    expect(albumOf(more, today, stoneOf, kept)).toEqual(album(goals))
  })
})
