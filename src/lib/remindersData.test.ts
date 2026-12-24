import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { applyChange, invertChange } from './planner'
import type { Reminder } from './reminders'
import { fetchRemindersAndNotes, persistReminders } from './remindersData'

type Row = Record<string, unknown>

/** What the database lets people write, as in shared_space.sql. */
const allowed: Record<string, string[]> = {
  POST: ['id', 'body', 'due_at'],
  PATCH: ['body', 'due_at', 'done'],
}

/** The table behind the real client, for one of the two people. */
function database(
  rows: Row[],
  { me = 'alex', torn = [] as Row[] | null } = {},
) {
  let table = rows
  const sent: [string, Row | Row[]][] = []
  const refuse = (code: string, status: number) =>
    Response.json({ code, message: 'no' }, { status })

  function answer(method: string, path: string, query: Row, body: Row[]) {
    if (method === 'GET') {
      const all = path.endsWith('/torn_pages') ? torn : table
      return all ? Response.json(all) : refuse('PGRST205', 404)
    }
    const id = String(query.id ?? '')
    const isMeant = (row: Row) =>
      id.startsWith('eq.')
        ? id === 'eq.' + row.id
        : id.slice(4, -1).split(',').includes(String(row.id))
    sent.push([method, method === 'DELETE' ? { id } : body])
    const fields = [body ?? []].flat().flatMap((row) => Object.keys(row))
    if (fields.some((name) => !allowed[method].includes(name)))
      return refuse('42501', 403)
    if (method === 'POST')
      for (const row of body)
        if (!table.some((other) => other.id === row.id))
          table.push({ created_by: me, done: false, ...row })
    if (method === 'PATCH')
      for (const row of table.filter(isMeant)) Object.assign(row, body)
    if (method === 'DELETE') table = table.filter((row) => !isMeant(row))
    return new Response(null, { status: 204 })
  }
  const client = createClient('https://db.test', 'key', {
    accessToken: async () => 'token',
    global: {
      async fetch(input, init) {
        const { pathname, searchParams } = new URL(String(input))
        return answer(
          init!.method!,
          pathname,
          Object.fromEntries(searchParams),
          init!.body ? JSON.parse(String(init!.body)) : undefined,
        )
      },
    },
  })
  return { client, sent, rows: () => table }
}

const car: Reminder = {
  id: 'car',
  title: 'Book the car service',
  due: '2026-12-23T09:00:00.000Z',
  done: false,
}
const vet: Reminder = { ...car, id: 'vet', title: 'Ring the vet' }
const rowOf = ({ id, title, due, done }: Reminder, by = 'alex') => ({
  id,
  body: title,
  due_at: due,
  done,
  created_by: by,
})

describe('reading the table', () => {
  const note = { id: 'n', body: 'Spare key', due_at: null, created_by: 'sam' }

  it('gives a reminder for what has a time, and leaves the pages as they are', async () => {
    const page = { id: 't', body: 'Old', torn_by: 'sam' }
    const { client } = database(
      [note, { ...rowOf(car), due_at: '2026-12-23T09:00:00.123000+00:00' }],
      { torn: [page] },
    )
    expect(await fetchRemindersAndNotes(client)).toEqual({
      reminders: [{ ...car, due: '2026-12-23T09:00:00.123Z' }],
      notes: [note],
      torn: [page],
    })
  })
  it('can do without the table for torn-out pages', async () => {
    const { client } = database([note], { torn: null })
    const { notes, torn } = await fetchRemindersAndNotes(client)
    expect({ notes, torn }).toEqual({ notes: [note], torn: [] })
  })
})

describe('saving a change', () => {
  const later = '2026-12-28T15:00:00.000Z'
  it.each<[string, Reminder[], Reminder[], unknown[]]>([
    ['nothing', [car], [{ ...car }], []],
    [
      'the words',
      [car],
      [{ ...car, title: 'Book the car' }],
      [['PATCH', { body: 'Book the car' }]],
    ],
    [
      'the day',
      [car],
      [{ ...car, due: later }],
      [['PATCH', { due_at: later, done: false }]],
    ],
    ['a tick', [car], [{ ...car, done: true }], [['PATCH', { done: true }]]],
    [
      'a new one',
      [],
      [car],
      [['POST', [{ id: 'car', body: car.title, due_at: car.due }]]],
    ],
    ['one less', [car], [], [['DELETE', { id: 'in.(car)' }]]],
  ])('sends %s and no more', async (_, prev, next, expected) => {
    const { client, sent, rows } = database(prev.map((r) => rowOf(r)))
    await persistReminders(client, prev, next)
    expect(sent).toEqual(expected)
    expect(rows()).toEqual(next.map((r) => rowOf(r)))
  })

  it('keeps what the other person did to it in the meantime', async () => {
    const { client, rows } = database([
      { ...rowOf(car), done: true },
      rowOf(vet),
    ])
    const change = {
      prev: [car, vet],
      next: [
        { ...car, title: 'Book the car' },
        { ...vet, due: later },
      ],
    }
    await persistReminders(client, change.prev, change.next)
    expect(rows()).toMatchObject([
      { body: 'Book the car', due_at: car.due, done: true },
      { body: vet.title, due_at: later, done: false },
    ])
  })
  it('gives an alert at its new time, though the other person just ticked it', async () => {
    const { client, rows } = database([{ ...rowOf(car), done: true }])
    const moved = { ...car, due: later }
    await persistReminders(client, [car], [moved])
    expect(rows()).toEqual([rowOf(moved)])
  })
  it('does not bring back what the other person has just deleted', async () => {
    const { client, rows } = database([])
    await persistReminders(client, [car], [{ ...car, done: true }])
    expect(rows()).toEqual([])
  })
  it('can be sent twice, when the first answer was lost', async () => {
    const { client, rows } = database([])
    await persistReminders(client, [], [car])
    await persistReminders(client, [], [car])
    expect(rows()).toHaveLength(1)
  })
})

describe('Undo', () => {
  it('brings one back ticked as it was, whoever wrote it', async () => {
    const done = { ...car, done: true }
    const { client, rows } = database([rowOf(done)], { me: 'sam' })
    const erase = { prev: [done], next: [] as Reminder[] }
    await persistReminders(client, erase.prev, erase.next)
    expect(rows()).toEqual([])
    const back = invertChange(erase)
    await persistReminders(client, back.prev, back.next)
    expect(rows()).toEqual([rowOf(done, 'sam')])
    expect(applyChange<Reminder>([], back)).toEqual([done])
  })
})
