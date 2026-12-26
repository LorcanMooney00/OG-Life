import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { addDays, toYmd } from '../date'
import { doneTogether, newGoal, tick, type Goal } from '../goals'
import { nameOf, type Kept } from './album'
import { keepPictures } from './keepPictures'
import { otherStone } from './stones'

type Row = Kept & { created_by: string; kept_at: number }
type Column = 'kept_at' | 'created_by' | 'kind' | 'page'
type Options = { onConflict: string; ignoreDuplicates: boolean }

/** The table in the database. Like that, it gives a thousand rows at most. */
function album(rows: Row[] = []) {
  const broken = { read: false, write: false }
  const answer = (data: unknown, isBroken: boolean) =>
    Promise.resolve(isBroken ? { error: { code: '57014' } } : { data })
  const as = (me: string) => {
    const select = () => {
      const columns: Column[] = []
      const inOrder = (a: Row, b: Row) =>
        columns.map((c) => (a[c] < b[c] ? -1 : +(a[c] > b[c]))).find(Boolean)!
      const query = {
        order: (column: Column) => (columns.push(column), query),
        range: (from: number, to: number) => {
          const sorted = [...rows].sort(inOrder)
          const page = sorted.slice(from, Math.min(to + 1, from + 1000))
          return answer(page, broken.read)
        },
      }
      return query
    }
    const upsert = (added: Row[], options: Options) => {
      expect(options.ignoreDuplicates).toBe(true)
      if (added.some((one) => one.created_by !== me)) return answer(null, true)
      const kept_at = rows.length
      const has = (one: Kept) =>
        rows.some((r) => r.created_by === me && nameOf(r) === nameOf(one))
      if (!broken.write)
        for (const one of added.filter((one) => !has(one)))
          rows.push({ ...one, kept_at })
      return answer(null, broken.write)
    }
    return { from: () => ({ select, upsert }) } as unknown as SupabaseClient
  }
  return { as, rows, broken }
}

const today = new Date(2027, 0, 7) // A Thursday.
/** What somebody's phone does. Alex has emeralds, and Sam has rubies. */
function look(table: ReturnType<typeof album>, me: string, goals: Goal[]) {
  const stone = me === 'alex' ? 'emerald' : 'ruby'
  const stoneOf = (by: string) => (by === me ? stone : otherStone(stone))
  const seen = goals.filter((goal) => goal.shared || goal.creator === me)
  return keepPictures(table.as(me), me, seen, today, stoneOf)
}
const goal = (id: string, changes: Partial<Goal> = {}) =>
  newGoal({
    ...{ id, title: id, creator: 'alex', shared: true, position: 1 },
    ...{ kind: 'week', start: '2026-12-21', repeat: 'weekly' },
    ...changes,
  })
const week = '2026-12-21'
const bins = tick(goal('Bins'), week, 'alex')
const hoover = goal('Hoover')
const hoovered = tick(hoover, week, 'sam')

describe('putting pictures in the album for good', () => {
  it('puts each in once, and leaves it as it was', async () => {
    const table = album()
    const kept = await look(table, 'alex', [bins])
    expect(kept.map(nameOf)).toEqual(['week' + week])
    expect(await look(table, 'alex', [bins, hoover])).toEqual(kept)
    expect(table.rows).toHaveLength(1)
  })

  it('works out the same week on both phones', async () => {
    const both = doneTogether(tick(goal('Shop'), week, 'sam'), week, true)
    const at = '2026-12-23T10:00:00.000Z'
    for (const { hands } of [bins, hoovered, both]) hands![week].at = at
    const own = (creator: string) =>
      tick(goal(creator, { creator, shared: false }), week, creator)
    const goals = [bins, hoovered, both, own('alex'), own('sam')]
    const [a] = await look(album(), 'alex', goals)
    const [b] = await look(album(), 'sam', goals.toReversed())
    expect(b).toEqual(a)
    expect(a).toMatchObject({
      picture: {
        lake: { stones: [['emerald'], ['ruby'], ['ruby', 'emerald']] },
      },
    })
  })

  it('takes over the copy that a partner has put in first', async () => {
    const table = album()
    const first = await look(table, 'sam', [bins, hoovered])
    expect(await look(table, 'alex', [bins, hoover])).toEqual(first)
    const [sams, alexs] = table.rows
    expect(alexs).toEqual({ ...sams, created_by: 'alex', kept_at: 1 })
  })

  it('has one for both again after each put in another at once', async () => {
    const table = album()
    const [first, second] = await Promise.all([
      look(table, 'sam', [bins, hoovered]),
      look(table, 'alex', [bins, hoover]),
    ])
    expect(second).not.toEqual(first)
    for (const me of ['alex', 'sam'])
      expect(await look(table, me, [])).toEqual(first)
  })

  it('finds all of them when there are more than a thousand rows', async () => {
    const table = album()
    const [picture] = await look(album(), 'alex', [bins])
    for (let i = 0; i < 1200; i++) {
      const page = toYmd(addDays(new Date(2030, 0, 7), 7 * i))
      const one = { ...picture, page } as Kept
      table.rows.push({ ...one, created_by: 'sam', kept_at: i })
    }
    expect(await look(table, 'alex', [])).toHaveLength(1200)
  })

  it('says when it could not read or write, and does it the next time', async () => {
    const table = album()
    for (const what of ['read', 'write'] as const) {
      table.broken[what] = true
      await expect(look(table, 'alex', [bins])).rejects.toBeTruthy()
      expect(table.rows).toEqual([])
      table.broken[what] = false
    }
    expect(await look(table, 'alex', [bins])).toHaveLength(1)
  })

  it('puts nothing in for somebody who has signed in meanwhile', async () => {
    const table = album()
    const stoneOf = () => 'emerald' as const
    const late = keepPictures(table.as('sam'), 'alex', [bins], today, stoneOf)
    await expect(late).rejects.toBeTruthy()
    expect(table.rows).toEqual([])
  })

  it('has room for a month with forty goals a day', async () => {
    const table = album()
    const days = Array.from({ length: 31 }, (_, i) =>
      toYmd(new Date(2026, 9, i + 1)),
    )
    const daily = { kind: 'day', repeat: 'daily', start: days[0] } as const
    const goals = Array.from({ length: 40 }, () =>
      goal(crypto.randomUUID(), { ...daily, shared: false, done: days }),
    )
    await look(table, 'alex', goals)
    const [{ kind, page, picture }] = table.rows
    expect([kind, page]).toEqual(['month', '2026-10-01'])
    // The database takes less than 40,000, with a few more spaces in it.
    expect(JSON.stringify(picture).length).toBeLessThan(35_000)
  })
})
