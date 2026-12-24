import type { NoteRow, TornRow } from '../../note'

type Row = Required<NoteRow>

const DAY = 24 * 60 * 60_000
export function refuse(code: string, message = 'no'): never {
  throw Object.assign(new Error(message), { code })
}

/** As `words_on` in the database has it. */
const wordsOn = (body: string) =>
  body
    .replace(/^[#☐☑]( |$)/gm, '')
    .replace(/\s*\n\s*/g, '\n')
    .trim()

function check(body: string) {
  if ([...body].length > 20_000)
    refuse('P0001', 'That page is too long to save.')
  if (!body.replaceAll(' ', '')) refuse('23514')
}

/**
 * For tests: a database that does what supabase/notes_book.sql makes it do. Its clock
 * can be so many milliseconds ahead.
 */
export function fakeServer(ahead = 0) {
  const book = new Map<string, Row>()
  const torn = new Map<string, TornRow>()
  let changes = 0
  let last = 0
  /** It writes times with more digits than a browser, and in another way. */
  function time() {
    last = Math.max(Date.now() + ahead, last + 1)
    return new Date(last).toISOString().replace('Z', '789+00:00')
  }
  const isKept = (page: TornRow) =>
    Date.parse(page.torn_at) > Date.now() - 30 * DAY
  /** A torn copy makes room for a page with its id. The count goes on from there. */
  function moveTorn(id: string): number {
    const page = torn.get(id)
    if (!page) return 0
    torn.delete(id)
    const other = id + '-' + ++changes
    torn.set(other, { ...page, id: other })
    return page.version!
  }

  const server = {
    /** Rows are never changed, only replaced. */
    page: (id: string) => book.get(id),
    rows: () => [...book.values()],
    torn: () => [...torn.values()].filter(isKept),
    version: () => String(changes),

    add(me: string, id: string, body: string) {
      check(body)
      if (book.has(id)) refuse('23505')
      const page = torn.get(id)
      const isSame = page?.body === body && page.created_by === me
      if (isSame) torn.delete(id)
      const version = 1 + (isSame ? page.version! : moveTorn(id))
      const at = time()
      const written = { created_by: me, created_at: at, signed: { [me]: at } }
      book.set(id, { id, body, ...written, version, front: false })
      changes++
    },
    change(me: string, id: string, body: string) {
      const row = book.get(id)!
      if (row.body === body) return
      check(body)
      const isSigned = wordsOn(body) !== wordsOn(row.body)
      const signed = isSigned ? { ...row.signed, [me]: time() } : row.signed
      book.set(id, { ...row, body, signed, version: row.version + 1 })
      changes++
    },
    keepAtFront(id: string, front: boolean) {
      book.set(id, { ...book.get(id)!, front })
      changes++
    },
    tearOut(me: string, id: string) {
      moveTorn(id)
      torn.set(id, { ...book.get(id)!, torn_by: me, torn_at: time() })
      book.delete(id)
      changes++
    },
    putBack(id: string) {
      const page = server.torn().find((page) => page.id === id)
      if (page) {
        const { created_by, created_at, body, signed, version, front } = page
        const written = { created_by, created_at, signed: signed! }
        book.set(id, { id, body, ...written, version: version!, front: front! })
        torn.delete(id)
        changes++
      }
      return book.has(id)
    },
  }
  return server
}
export type FakeServer = ReturnType<typeof fakeServer>
