import { createClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { newGoal, type Goal } from './goals'
import { fetchGoals, persistGoals } from './goalsData'

type Row = Record<string, unknown>
const passes: Record<string, (has: string, value: string) => boolean> = {
  eq: (has, value) => has === value,
  neq: (has, value) => has !== value,
  gte: (has, value) => has >= value,
  in: (has, value) => value.slice(1, -1).split(',').includes(has),
}

/** Two tables that answer the real client, and a list of what was asked. */
function database() {
  const tables: Record<string, Row[]> = { goals: [], goal_checks: [] }
  const keys: Record<string, string[]> = {
    goals: ['id'],
    goal_checks: ['goal_id', 'occurrence'],
  }
  const asked: string[] = []
  function answer(method: string, url: URL, body: Row[]) {
    const table = url.pathname.split('/').at(-1)!
    const ask = url.searchParams
    const test = (row: Row, column: string, rule: string) => {
      const [, how, value] = /^(\w+)\.(.*)$/.exec(rule)!
      return passes[how](String(row[column]), value)
    }
    const chosen = (row: Row) =>
      [...ask].every(
        ([name, rule]) => !(name in row) || test(row, name, rule),
      ) &&
      (!ask.has('or') ||
        ask
          .get('or')!
          .slice(1, -1)
          .split(',')
          .some((rule) => {
            const [, column, rest] = /^(\w+)\.(.*)$/.exec(rule)!
            return test(row, column, rest)
          }))
    const rows = tables[table]
    if (method === 'GET') {
      const from = Number(ask.get('offset'))
      return rows
        .filter(chosen)
        .sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))
        .slice(from, from + Math.min(1000, Number(ask.get('limit'))))
        .map((row) => ({
          ...row,
          goal_checks: tables.goal_checks
            .filter((check) => check.goal_id === row.id)
            .sort((a, b) => (a.occurrence! < b.occurrence! ? 1 : -1))
            .slice(0, Number(ask.get('goal_checks.limit'))),
        }))
    }
    if (method === 'POST')
      for (const row of body)
        if (!rows.some((r) => keys[table].every((k) => r[k] === row[k])))
          rows.push({ created_by: 'me', ...row })
    if (method === 'PATCH')
      for (const row of rows.filter(chosen)) Object.assign(row, body)
    if (method === 'DELETE') tables[table] = rows.filter((row) => !chosen(row))
    return null
  }
  const client = createClient('https://db.test', 'key', {
    accessToken: async () => 'token',
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input))
        const body = init?.body ? JSON.parse(String(init.body)) : null
        asked.push(init!.method + ' ' + url.pathname.split('/').at(-1))
        return Response.json(answer(init!.method!, url, body))
      },
    },
  })
  return { client, tables, asked }
}

const goal = (changes: Partial<Goal> = {}) =>
  newGoal({
    id: 'g',
    title: 'Bins out',
    creator: 'me',
    kind: 'day',
    start: '2026-12-24',
    position: 1,
    ...changes,
  })

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 24, 10, 10))
})
afterEach(() => void vi.useRealTimers())

describe('loading goals', () => {
  it('leaves out only what came once, over a year ago', async () => {
    const { client } = database()
    const kept = {
      'came once this year': { start: '2025-12-24' },
      'is still to come': { start: '2027-02-01' },
      'comes round': { start: '2019-01-01', repeat: 'weekly' },
      'to aim for': { start: '2019-01-01', kind: 'aim' },
    } as const
    await persistGoals(
      client,
      [],
      [
        ...Object.entries(kept).map(([id, changes]) =>
          goal({ id, ...changes }),
        ),
        goal({ id: 'long over', start: '2025-12-23' }),
        goal({ id: 'week long over', start: '2025-12-15', kind: 'week' }),
      ],
    )
    const loaded = await fetchGoals(client)
    expect(loaded.map(({ id }) => id).sort()).toEqual(Object.keys(kept).sort())
  })
})
