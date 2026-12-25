import { me, sample, type Row } from './sample'

// As much of a database as the app asks for, in the memory of the page.

const tables = sample()
const missing = { code: 'PGRST205', message: 'Not in the test copy' }

/** Which rows a question is about. */
function asked(query: URLSearchParams) {
  const tests = [...query].flatMap(([column, value]) => {
    if (value.startsWith('eq.')) {
      const wanted = value.slice(3)
      return [(row: Row) => String(row[column]) === wanted]
    }
    if (!value.startsWith('in.(')) return []
    const wanted = value.slice(4, -1).split(',')
    const all = new Set(wanted.map((one) => one.replaceAll('"', '')))
    return [(row: Row) => all.has(String(row[column]))]
  })
  return (row: Row) => tests.every((test) => test(row))
}

/** What makes two rows the same one. */
const sameAs = (row: Row) => (other: Row) =>
  row.occurrence !== undefined
    ? ['event_id', 'goal_id', 'occurrence'].every((c) => row[c] === other[c])
    : !!row.id && row.id === other.id

function added(table: string, row: Row): Row {
  const now = new Date().toISOString()
  const always = { created_by: me, created_at: now, updated_at: now }
  const id = 'occurrence' in row ? {} : { id: 'new-' + Math.random() }
  const check = {
    skipped: false,
    together: false,
    checked_by: me,
    checked_at: now,
  }
  const entry = {
    done: false,
    due_at: null,
    front: false,
    version: 1,
    signed: { [me]: now },
  }
  return {
    ...id,
    ...always,
    ...(table === 'goal_checks' && check),
    ...(table === 'shared_entries' && entry),
    ...row,
  }
}

function put(table: string, body: Row | Row[]) {
  const news = [body]
    .flat()
    .filter((row) => !tables[table].some(sameAs(row)))
    .map((row) => added(table, row))
  tables[table].push(...news)
  return news
}

function change(rows: Row[], body: Row) {
  for (const row of rows) {
    if ('body' in body && body.body !== row.body)
      row.version = +row.version! + 1
    Object.assign(row, body)
  }
  return rows
}

function takeOut(table: string, rows: Row[]) {
  tables[table] = tables[table].filter((row) => !rows.includes(row))
  const torn = { torn_by: me, torn_at: new Date().toISOString() }
  if (table === 'shared_entries')
    for (const row of rows)
      if (!row.due_at) tables.torn_pages.push({ ...row, ...torn })
  return rows
}

/** One question to a table, or one change to it. */
export function ask(
  method: string,
  table: string,
  query: URLSearchParams,
  body: Row | Row[],
): [status: number, answer: unknown] {
  if (!tables[table]) return [404, missing]
  if (method === 'POST') return [201, put(table, body)]
  const rows = tables[table].filter(asked(query))
  if (method === 'PATCH') return [200, change(rows, body as Row)]
  if (method === 'DELETE') return [200, takeOut(table, rows)]
  const from = Number(query.get('offset') ?? 0)
  const page = rows.slice(from, from + Number(query.get('limit') ?? 1000))
  if (table !== 'goals') return [200, page]
  const checksOf = ({ id }: Row) =>
    tables.goal_checks.filter(({ goal_id }) => goal_id === id)
  return [200, page.map((row) => ({ ...row, goal_checks: checksOf(row) }))]
}

/** What the app asks a function of the database for. */
export function call(
  name: string,
  body: Row,
): [status: number, answer: unknown] {
  if (name === 'space_invitations') return [200, []]
  if (name === 'calendar_events_for_month') {
    const [start, end] = [String(body.p_start), String(body.p_end)]
    const within = ({ event_date, recurrence }: Row) =>
      String(event_date) <= end &&
      (recurrence !== 'none' || String(event_date) >= start)
    return [200, tables.calendar_events.filter(within)]
  }
  if (name === 'put_back') {
    const page = tables.torn_pages.find(({ id }) => id === body.page)
    if (page) {
      tables.torn_pages = tables.torn_pages.filter((one) => one !== page)
      tables.shared_entries.push(page)
    }
    return [200, !!page]
  }
  // Without it the app loads everything again, which costs nothing here.
  return [404, { code: 'PGRST202', message: 'Not in the test copy' }]
}
