import { createClient } from '@supabase/supabase-js'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { changeGoal } from './changeGoal'
import { addDays, parseYmd, toYmd } from './date'
import { doneTogether, newGoal, tick, without, type Goal } from './goals'
import { fetchGoals, persistGoals } from './goalsData'

type Row = Record<string, unknown>

/** Whether a row passes a rule such as `kind.eq.aim` or `id.in.(a,b)`. */
function passes(row: Row, rule: string) {
  const [, column, how, wanted] = /^(\w+)\.(\w+)\.\(?(.*?)\)?$/.exec(rule)!
  const has = String(row[column])
  if (how === 'gte') return has >= wanted
  return wanted.split(',').includes(has) === (how !== 'neq')
}

/** Two tables that answer the real client, and all that they were sent. */
function database() {
  const tables: Record<string, Row[]> = { goals: [], goal_checks: [] }
  const sent: [string, string, Row | Row[]][] = []
  /** Reasons to refuse, by table, and which reply gets lost on the way. */
  const trouble = { refuse: {} as Record<string, string>, lose: 0 }
  /** What the database says of a new row by itself, as `now` is stopped here. */
  const own: Record<string, Row> = {
    goals: { created_by: 'me' },
    goal_checks: { checked_by: 'me', checked_at: '2026-12-24T10:10:00+00:00' },
  }

  const passesAny = (row: Row, or: string) =>
    or
      .slice(1, -1)
      .split(',')
      .some((rule) => passes(row, rule))
  function read({ or, offset, limit, ...checks }: Record<string, string>) {
    const newest = checks['goal_checks.order'] === 'occurrence.desc' ? -1 : 1
    return tables.goals
      .filter((row) => passesAny(row, or))
      .slice(+offset, +offset + Math.min(1000, +limit))
      .map((row) => ({
        ...row,
        goal_checks: tables.goal_checks
          .filter(({ goal_id }) => goal_id === row.id)
          .sort((a, b) => (a.occurrence! < b.occurrence! ? -newest : newest))
          .slice(0, +checks['goal_checks.limit']),
      }))
  }
  function write(table: string, query: Row, body: Row[], init: RequestInit) {
    const isMeant = (row: Row) =>
      Object.entries(query).every(([name, rule]) =>
        name === 'or'
          ? passesAny(row, String(rule))
          : passes(row, name + '.' + rule),
      )
    if (init.method === 'DELETE')
      tables[table] = tables[table].filter((row) => !isMeant(row))
    if (init.method === 'PATCH')
      for (const row of tables[table].filter(isMeant)) Object.assign(row, body)
    if (init.method === 'POST')
      for (const row of body) {
        const key = String(query.on_conflict).split(',')
        const there = tables[table].find((other) =>
          key.every((name) => other[name] === row[name]),
        )
        const prefers = new Headers(init.headers).get('Prefer')!
        if (!there) {
          const said = Object.entries(row).filter(([, value]) => value !== null)
          const isTick = table === 'goal_checks'
          const all = isTick ? Object.fromEntries(said) : row
          tables[table].push({ ...own[table], ...all })
        }
        if (there && !prefers.includes('ignore-duplicates'))
          Object.assign(there, row)
      }
  }

  const client = createClient('https://db.test', 'key', {
    accessToken: async () => 'token',
    global: {
      async fetch(input, init) {
        const { pathname, searchParams } = new URL(String(input))
        const table = pathname.split('/').at(-1)!
        const query = Object.fromEntries(searchParams)
        if (init!.method === 'GET') return Response.json(read(query))
        const body = init!.body ? JSON.parse(String(init!.body)) : null
        const rows = Array.isArray(body) ? body : { ...query, ...body }
        sent.push([init!.method!, table, rows])
        const code = trouble.refuse[table]
        if (code) return Response.json({ code }, { status: 400 })
        write(table, query, body, init!)
        if (sent.length === trouble.lose) throw new TypeError('Failed to fetch')
        return new Response(null, { status: 204 })
      },
    },
  })
  return { client, tables, sent, trouble }
}

const day = '2026-12-24'
const goal = (changes: Partial<Goal> = {}) =>
  newGoal({
    id: 'g',
    title: 'Bins out',
    creator: 'me',
    kind: 'day',
    start: '2026-12-22',
    repeat: 'daily',
    position: 1,
    ...changes,
  })
// Stopped before anything is ticked, as a tick says when it was made.
vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 24, 10, 10) })
afterAll(() => void vi.useRealTimers())

const plain = goal()
const ticked = tick(plain, day, 'me')
const both = doneTogether(ticked, day, true)
const leftOut = without(plain, day)
/** As an older copy of the app has it, which knows nothing of who ticked it. */
const unsigned = goal({ done: [day] })

describe('saving a change', () => {
  const change = (body: Row) => ['PATCH', 'goals', { id: 'eq.g', ...body }]
  const add = (occurrence: string, { skipped = false, goal = plain } = {}) => {
    const {
      by = null,
      at = null,
      together = false,
    } = goal.hands?.[occurrence] ?? {}
    const row = { goal_id: 'g', occurrence, skipped, together }
    return ['POST', 'goal_checks', [{ ...row, checked_by: by, checked_at: at }]]
  }
  const remove = (days: string, skipped = false) => [
    'DELETE',
    'goal_checks',
    { goal_id: 'eq.g', skipped: 'eq.' + skipped, occurrence: `in.(${days})` },
  ]
  const say = (together: boolean) => [
    'PATCH',
    'goal_checks',
    { goal_id: 'eq.g', occurrence: 'eq.' + day, skipped: 'eq.false', together },
  ]
  const when = { kind: 'day', starts_on: '2026-12-22', repeat: 'daily' }
  const tickedOut = without(ticked, day)
  const early = tick(goal({ repeat: 'once', start: '2026-12-26' }), day)
  it.each<[string, Goal, Goal, unknown[]]>([
    ['nothing', plain, goal(), []],
    ['its name', plain, goal({ title: 'Bins' }), [change({ title: 'Bins' })]],
    ['its place', plain, goal({ position: 2 }), [change({ position: 2 })]],
    ['who sees it', plain, goal({ shared: true }), [change({ shared: true })]],
    [
      'all of when it comes',
      plain,
      goal({ until: day }),
      [change({ ...when, ends_on: day })],
    ],
    [
      'one tick',
      tick(plain, '2026-12-23'),
      tick(tick(plain, '2026-12-23'), day, 'me'),
      [add(day, { goal: ticked })],
    ],
    ['one tick taken back', ticked, plain, [remove(day)]],
    ['a page left out', plain, leftOut, [add(day, { skipped: true })]],
    ['a page put back', leftOut, plain, [remove(day, true)]],
    [
      'a tick making way for that',
      ticked,
      tickedOut,
      [remove(day), add(day, { skipped: true })],
    ],
    [
      'a tick coming back with Undo',
      tickedOut,
      ticked,
      [remove(day, true), add(day, { goal: ticked })],
    ],
    ['a tick for both', plain, both, [add(day, { goal: both })]],
    ['that both did it', ticked, both, [say(true)]],
    ['that only one of them did', both, ticked, [say(false)]],
    [
      'that both did it, on the day it was ticked',
      early,
      doneTogether(early, '2026-12-26', true),
      [say(true)],
    ],
    [
      'that both did it, of one tick out of two',
      tick(ticked, '2026-12-23'),
      doneTogether(tick(ticked, '2026-12-23'), day, true),
      [say(true)],
    ],
    [
      'a tick for both making way for a page left out',
      both,
      without(both, day),
      [remove(day), add(day, { skipped: true })],
    ],
    ['a tick from an older copy', plain, unsigned, [add(day)]],
    ['such a tick taken back', unsigned, plain, [remove(day)]],
    ['nothing once such a tick is loaded', unsigned, ticked, []],
    ['nothing when it is not known who did it', both, unsigned, []],
  ])('sends %s and no more', async (_, prev, next, expected) => {
    const { client, sent } = database()
    await persistGoals(client, [prev], [next])
    expect(sent).toEqual(expected)
  })

  /** Erases one, writes one, and changes the words and the ticks of a third. */
  const before = [{ ...both, id: 'old' }, ticked]
  const after = [
    { ...tick(plain, '2026-12-23', 'me'), title: 'Bins' },
    { ...ticked, id: 'new', skipped: ['2026-12-23'] },
  ]
  it('leaves no alert on a day that only the kind before it had', async () => {
    const { client, tables } = database()
    await persistGoals(client, [], [goal({ kind: 'week', repeat: 'weekly' })])
    tables.goals[0].alert_minutes = -300
    const [week] = await fetchGoals(client)
    expect(week.alert).toBe(19 * 60)
    await persistGoals(client, [week], [{ ...week, kind: 'day' }])
    expect(tables.goals[0]).toMatchObject({ kind: 'day', alert_minutes: 1140 })
  })
  it('brings an erased goal back with its ticks when that is undone', async () => {
    const { client } = database()
    await persistGoals(client, [], before)
    await persistGoals(client, before, after)
    await persistGoals(client, after, before)
    expect(await fetchGoals(client)).toEqual(expect.arrayContaining(before))
  })
  it('comes to the same when a reply was lost and it is sent again', async () => {
    for (let lose = 1; lose <= 5; lose++) {
      const { client, sent, trouble } = database()
      await persistGoals(client, [], before)
      trouble.lose = sent.length + lose
      await expect(persistGoals(client, before, after)).rejects.toThrow()
      await persistGoals(client, before, after)
      expect(await fetchGoals(client)).toEqual(after)
    }
  })
  it('keeps who made a tick when its goal moves, and when that is undone', async () => {
    const { client } = database()
    const at = '2026-12-22T21:05:06.123Z'
    const tuesday = { by: 'partner', at, together: true }
    const bins = goal({
      ...{ repeat: 'weekly', done: ['2026-12-22'] },
      hands: { '2026-12-22': tuesday },
    })
    const today = parseYmd(day)
    const moved = changeGoal(bins, { weekday: 0 }, today, today)
    const hands = async () => (await fetchGoals(client))[0].hands
    await persistGoals(client, [], [bins])
    expect(await hands()).toEqual({ '2026-12-22': tuesday })
    await persistGoals(client, [bins], [moved])
    expect(await hands()).toEqual({ '2026-12-21': tuesday })
    await persistGoals(client, [moved], [])
    await persistGoals(client, [], [moved])
    expect(await hands()).toEqual({ '2026-12-21': tuesday })
  })
  it.each([
    ['lets go of a tick', 'goal_checks', '23503', true],
    ['lets go of a tick', 'goal_checks', '42501', true],
    ['reports a tick', 'goal_checks', 'P0001', false],
    ['reports a change', 'goals', '42501', false],
  ])('%s when %s answers %s', async (_, table, code, fine) => {
    const { client, trouble } = database()
    trouble.refuse = { [table]: code }
    const saved = persistGoals(client, [plain], [{ ...ticked, title: table }])
    if (fine) await saved
    else await expect(saved).rejects.toMatchObject({ code })
  })
})

describe('two phones that change the same goal', () => {
  type Step = [was: Goal, is: Goal]
  const ticks: Step = [plain, ticked]
  const earlier: Step = [plain, tick(plain, '2026-12-23')]
  const renames: Step = [plain, goal({ title: 'Bins' })]
  const leaves: Step = [plain, leftOut]
  const shares: Step = [ticked, both]
  const hands = both.hands
  const weekly = goal({ kind: 'week', start: '2026-12-21', repeat: 'weekly' })
  const moved = goal({ start: '2026-12-30' })
  const back = ([was, is]: Step): Step => [is, was]
  it.each<[string, Step[], Partial<Goal>]>([
    ['ticks for two days', [earlier, ticks], { done: [day, '2026-12-23'] }],
    ['the same tick once', [ticks, ticks], { done: [day] }],
    ['a new name and a tick', [renames, ticks], { title: 'Bins', done: [day] }],
    [
      'a tick when a new name is undone',
      [renames, ticks, back(renames)],
      { title: 'Bins out', done: [day] },
    ],
    [
      'a tick when leaving that day out is undone',
      [ticks, leaves, back(leaves)],
      { done: [day], skipped: [] },
    ],
    [
      'a day left out when a tick there is undone',
      [leaves, ticks, back(ticks)],
      { done: [], skipped: [day] },
    ],
    ['one tick for both', [ticks, shares], { done: [day], hands }],
    [
      'that both did it when a new name is undone',
      [renames, ticks, shares, back(renames)],
      { title: 'Bins out', done: [day], hands },
    ],
    [
      'a tick taken back, whoever did it',
      [ticks, back(ticks), shares],
      { done: [], skipped: [], hands: {} },
    ],
    [
      'a day left out, whoever did it before',
      [ticks, back(ticks), leaves, shares],
      { done: [], skipped: [day], hands: {} },
    ],
    [
      'one whole answer to when it comes',
      [
        [plain, weekly],
        [plain, moved],
      ],
      moved,
    ],
  ])('keep %s', async (_, steps, expected) => {
    const { client } = database()
    await persistGoals(client, [], [plain])
    for (const [was, is] of steps) await persistGoals(client, [was], [is])
    expect((await fetchGoals(client))[0]).toMatchObject(expected)
  })
})

describe('loading goals', () => {
  const ids = (goals: Goal[]) => goals.map(({ id }) => id)
  it('has all of them, however many, and the newest ticks of each', async () => {
    const { client, sent } = database()
    const days = Array.from({ length: 600 }, (_, i) =>
      toYmd(addDays(parseYmd(day), -i)),
    )
    const goals = Array.from({ length: 1200 }, (_, i) =>
      goal({ id: 'g' + i, done: i === 1100 ? days : [] }),
    )
    await persistGoals(client, [], goals)
    expect(sent.map(([, table, rows]) => [table, rows.length])).toEqual([
      ['goals', 500],
      ['goals', 500],
      ['goals', 200],
      ['goal_checks', 500],
      ['goal_checks', 100],
    ])
    const loaded = await fetchGoals(client)
    expect(ids(loaded)).toEqual(ids(goals))
    expect(loaded[1100].done).toEqual(days.slice(0, 400))
  })
  it('knows who ticked it and when, and nothing of a page left out', async () => {
    const { client, tables } = database()
    await persistGoals(client, [], [plain])
    const at = '2026-12-23T21:05:06.123456+00:00'
    const check = { goal_id: 'g', skipped: false, checked_at: at }
    const by = (checked_by: string | null, day: number, together = false) => ({
      ...{ ...check, occurrence: '2026-12-' + day, checked_by, together },
    })
    tables.goal_checks = [
      by('me', 20),
      by('partner', 21, true),
      // Their account is gone.
      by(null, 22),
      { ...by('partner', 23), skipped: true },
    ]
    const [{ hands }] = await fetchGoals(client)
    const hand = { at: '2026-12-23T21:05:06.123Z', together: false }
    expect(hands).toEqual({
      '2026-12-20': { ...hand, by: 'me' },
      '2026-12-21': { ...hand, by: 'partner', together: true },
      '2026-12-22': { ...hand, by: null },
    })
  })
  it('starts afresh as an aim, also without the ticks that are not loaded', async () => {
    const { client } = database()
    const days = Array.from({ length: 450 }, (_, i) =>
      toYmd(addDays(parseYmd(day), -i)),
    )
    await persistGoals(
      client,
      [],
      [goal({ done: days }), goal({ id: 'other', done: [day] })],
    )
    const [daily, other] = await fetchGoals(client)
    const aim: Goal = { ...daily, kind: 'aim', repeat: 'once', done: [] }
    await persistGoals(client, [daily, other], [aim, other])
    expect((await fetchGoals(client)).map(({ done }) => done)).toEqual([
      [],
      [day],
    ])
  })
  it('keeps what a partner ticked on the only day that is left', async () => {
    const once: Goal = { ...plain, start: day, repeat: 'once' }
    const aim: Goal = { ...once, kind: 'aim' }
    for (const [partners, mine, done] of [
      [ticked, once, [day]],
      [ticked, aim, []],
      [leftOut, once, []],
    ] as const) {
      const { client } = database()
      await persistGoals(client, [], [partners])
      await persistGoals(client, [plain], [mine])
      const [goal] = await fetchGoals(client)
      expect(goal).toMatchObject({ done, skipped: [] })
    }
  })
  it('leaves out only what came once, over a year ago', async () => {
    const { client } = database()
    const kept = [
      goal({ id: 'once this year', repeat: 'once', start: '2025-12-24' }),
      goal({ id: 'still to come', repeat: 'once', start: '2027-02-01' }),
      goal({ id: 'comes round', start: '2019-01-01' }),
      goal({
        id: 'to aim for',
        kind: 'aim',
        repeat: 'once',
        start: '2019-01-01',
      }),
    ]
    const over = goal({ id: 'over', repeat: 'once', start: '2025-12-23' })
    await persistGoals(client, [], [over, ...kept])
    expect(ids(await fetchGoals(client))).toEqual(ids(kept))
  })
})
