import type { SupabaseClient } from '@supabase/supabase-js'
import { refuse, type FakeServer } from './fakeServer'
import type { NoteRow } from '../../note'

/**
 * What becomes of a request. An unanswered one gets there, but nobody hears. If the
 * connection breaks before the answer, the browser can send it again by itself.
 */
export type Fate = 'ok' | 'lost' | 'unanswered' | 'repeated' | { code: string }

export type Network = {
  /** For a request about the page with this id. */
  fate: (request: string, id: string) => Fate
  /** How long a request is on its way, and the reply again. */
  delay: () => number
  /** Lets something else happen on the server just before a request gets there. */
  before?: (request: string) => void
  /** False once the app has been closed, which no reply reaches any more. */
  hears?: () => boolean
}

/** For tests: the part of supabase-js that the Notes book uses, for one person. */
export function fakeClient(
  server: FakeServer,
  me: string,
  network: Network,
): SupabaseClient {
  async function onItsWay() {
    const time = network.delay()
    if (time) await new Promise((done) => setTimeout(done, time))
  }
  async function backAgain() {
    await onItsWay()
    if (network.hears?.() === false) await new Promise(() => {})
  }
  async function send(request: string, id: string, run: () => unknown) {
    const fate = network.fate(request, id)
    const nothing = { data: null, error: { code: '', message: 'Failed' } }
    await onItsWay()
    if (fate === 'lost') {
      await backAgain()
      return nothing
    }
    let reply
    try {
      network.before?.(request)
      if (typeof fate === 'object') refuse(fate.code)
      if (fate === 'repeated') {
        run()
        await onItsWay()
      }
      reply = { data: run(), error: null }
    } catch (error) {
      reply = { data: null, error }
    }
    await backAgain()
    return fate === 'unanswered' ? nothing : reply
  }

  function from(table: string) {
    const wanted: [string, unknown][] = []
    let id = ''
    const found = () =>
      (table === 'torn_pages' ? server.torn() : server.rows()).filter((row) =>
        wanted.every(([name, value]) => row[name as 'id'] === value),
      )
    let request = table === 'torn_pages' ? 'read torn' : 'read'
    let run: () => NoteRow[] = found
    const ask = (name: string, answer: () => NoteRow[]) => {
      request = name
      run = answer
      return query
    }
    function only(fields: object, ...allowed: string[]) {
      if (Object.keys(fields).some((field) => !allowed.includes(field)))
        refuse('42501')
    }
    const query = {
      select: () => query,
      eq(column: string, value: unknown) {
        if (column === 'id') id = String(value)
        wanted.push([column, value])
        return query
      },
      insert(row: { id: string; body: string }) {
        id = row.id
        return ask('add', () => {
          only(row, 'id', 'body')
          server.add(me, id, row.body)
          return [server.page(id)!]
        })
      },
      update: (fields: { body?: string; front?: boolean }) =>
        ask(fields.body === undefined ? 'front' : 'change', () => {
          only(fields, 'body', 'front')
          return found().map(({ id }) => {
            if (fields.body !== undefined) server.change(me, id, fields.body)
            if (fields.front !== undefined) server.keepAtFront(id, fields.front)
            return server.page(id)!
          })
        }),
      delete: () =>
        ask('tear', () => {
          const rows = found()
          for (const { id } of rows) server.tearOut(me, id)
          return rows
        }),
      then: <T>(done: (reply: unknown) => T) =>
        send(request, id, () => run()).then(done),
    }
    return query
  }
  const rpc = (_: 'put_back', { page }: { page: string }) =>
    send('put back', page, () => server.putBack(page))
  return { from, rpc } as unknown as SupabaseClient
}
