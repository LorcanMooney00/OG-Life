import type { Outbox } from '../outbox'
import { outboxFor } from '../sync'
import { isOut, sameWords } from './draft'
import { linesOf, wordsIn } from './lines'
import { nameOf } from './names'
import type { NoteRow, NotesState, TornRow } from './note'
import { pagesFor, type Pages } from './pages'
import { nextStep } from './steps'

/** The pages of one account, with what was written here already on them. */
export type Notes = {
  subscribe: (listener: () => void) => () => void
  snapshot: () => NotesState
  /** What the server has now. `version` is what it calls that list. */
  receive: (rows: NoteRow[], torn: TornRow[], version?: string) => void
  /** The list that was received, or undefined once something of it was saved here. */
  version: () => string | undefined
  /** Called with every change, and makes a page if there is none with this id. */
  write: (id: string, body: string) => void
  keepAtFront: (id: string, front: boolean) => void
  /**
   * With the words it had when it was opened, if it was rubbed out bare since. A page
   * that never had any words is just gone.
   */
  tearOut: (id: string, words?: string) => void
  putBack: (id: string) => void
  /** Pages that have been looked at and left, so nothing on them is news any more. */
  read: (ids: string[]) => void
  /** Sends what is waiting now, as on leaving a page. */
  flush: () => void
}

/** Written words are sent once the pen rests, and now and then while it doesn't. */
const REST_MS = 2_000
const LONGEST_MS = 10_000
/** Enough of its first words for a message about it. */
const NAME = 60

const now = () => new Date().toISOString()

/**
 * Changes are on the page and on the device at once. The outbox only hears that a
 * page has something to send, and takes the newest of it when its turn comes.
 */
export function createNotes(
  pages: Pages,
  outbox: Pick<Outbox, 'push' | 'holds' | 'subscribe'>,
): Notes {
  /** Changed, and the server may not have it yet. */
  const due = new Set(pages.drafts())
  let timer: ReturnType<typeof setTimeout> | undefined
  let since = 0
  let isUrgent = false

  function send() {
    clearTimeout(timer)
    timer = undefined
    since = 0
    for (const id of due) {
      const draft = pages.draft(id)
      if (!draft || !nextStep(draft)) due.delete(id)
      else if (!outbox.holds(id)) {
        const name = nameOf(linesOf(draft.body)).slice(0, NAME)
        outbox.push({ kind: 'note', prev: [], next: [{ id, name }] })
      }
    }
  }
  function sendSoon() {
    since ||= Date.now()
    clearTimeout(timer)
    const left = since + LONGEST_MS - Date.now()
    timer = setTimeout(send, Math.max(0, Math.min(REST_MS, left)))
  }
  function flush() {
    isUrgent = true
    send()
  }
  // A page can have been written on while it was being sent.
  outbox.subscribe(() => {
    if (!due.size || timer) return
    if (isUrgent) send()
    else sendSoon()
  })

  function tearOut(id: string, words = '') {
    pages.change(id, (draft) => {
      const known = [draft.tried?.body ?? '', draft.base.body]
      const body = [draft.body, words, ...known].find(wordsIn)
      return body ? { ...draft, body, tornAt: now() } : undefined
    })
    due.add(id)
  }

  // One that was rubbed out bare when the app was closed has been torn out as well.
  for (const id of due) if (!wordsIn(pages.shown(id)!.body)) tearOut(id)
  if (due.size) timer = setTimeout(send)

  return {
    subscribe: pages.subscribe,
    snapshot: pages.snapshot,
    receive: pages.receive,
    version: pages.version,
    read: pages.read,
    write(id, body) {
      if (body === (pages.shown(id)?.body ?? '')) return
      pages.change(id, (draft) => ({
        ...draft,
        body,
        writtenAt: sameWords(body, draft.body) ? draft.writtenAt : now(),
        // The last letters can come in just after it was torn out.
        tornAt: isOut(draft) ? (draft.tornAt ?? now()) : draft.tornAt,
      }))
      due.add(id)
      isUrgent = false
      sendSoon()
    },
    keepAtFront(id, front) {
      if (!pages.shown(id)) return
      pages.change(id, (draft) => ({ ...draft, front }))
      due.add(id)
      flush()
    },
    tearOut(id, words) {
      if (!pages.shown(id)) return
      tearOut(id, words)
      flush()
    },
    putBack(id) {
      if (!pages.shown(id)) return
      pages.change(id, (draft) => ({ ...draft, tornAt: null }))
      due.add(id)
      flush()
    },
    flush,
  }
}

const stores = new Map<string, Notes>()

/** One for each account. It outlives the page that is open. */
export function notesFor(userId: string): Notes {
  const existing = stores.get(userId)
  if (existing) return existing
  const pages = pagesFor(userId)
  const notes = createNotes(pages, outboxFor(userId))
  stores.set(userId, notes)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) notes.flush()
    // What other tabs do is not always told to one that sleeps.
    else pages.catchUp()
  })
  window.addEventListener('pagehide', notes.flush)
  return notes
}
