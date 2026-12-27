import type { Outbox } from '../../outbox'
import { outboxFor } from '../../sync'
import { isOut, sameWords } from './draft'
import { keepFullest } from './fullest'
import { linesOf, wordsIn } from '../lines'
import { nameOf } from '../names'
import { isTorn, type NoteRow, type NotesState, type TornRow } from '../note'
import { pagesFor, type Pages } from './pages'

/** The pages of one account, with what was written here already on them. */
export type Notes = {
  subscribe: (listener: () => void) => () => void
  snapshot: () => NotesState
  /** What the server has now. `version` is what it calls that list. */
  receive: (rows: NoteRow[], torn: TornRow[], version?: string) => void
  /** The list that was received, or undefined once something of it was saved here. */
  version: () => string | undefined
  /** Called when a page is opened. `was` still has what is crossed out on it. */
  open: (id: string, was: string) => void
  /** Called with every change, and makes a page if there is none with this id. */
  write: (id: string, body: string) => void
  keepAtFront: (id: string, front: boolean) => void
  tearOut: (id: string) => void
  putBack: (id: string) => void
  /** Pages that have been looked at, so nothing on them is news any more. */
  read: (ids: string[]) => void
  /**
   * Called when a page is closed. One that was rubbed out bare is torn out then, and
   * its words come back. One that never had any is just gone.
   */
  leave: (id: string) => string | undefined
  /** Sends what is waiting now. */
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
  outbox: Pick<Outbox, 'push' | 'holds' | 'flush' | 'snapshot' | 'subscribe'>,
): Notes {
  let timer: ReturnType<typeof setTimeout> | undefined
  let since = 0
  let isUrgent = false
  let isSending = false
  /** What was on the pages that are open. */
  const opened = new Map<string, ReturnType<typeof keepFullest>>()

  function push(id: string) {
    const name = nameOf(linesOf(pages.shown(id)!.body)).slice(0, NAME)
    outbox.push({ kind: 'note', page: { id, name } })
  }
  function send() {
    clearTimeout(timer)
    timer = undefined
    since = 0
    isSending = true
    try {
      for (const id of pages.toSend())
        if (!outbox.holds(id)) push(id)
        // It waits since there was no signal. Every change gives it another try.
        else if (outbox.snapshot().waiting) void outbox.flush(true)
      // A guest has to know, as these are gone with the app.
      pages.homeless().forEach(push)
    } finally {
      isSending = false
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
  /** Something can be left after a save, or because of what a list brought. */
  function goOn() {
    // Every page that is pushed leads here as well, and with many there is no end to it.
    if (isSending || timer || !pages.toSend().length) return
    if (isUrgent) send()
    else sendSoon()
  }
  outbox.subscribe(goOn)
  // The pen can be in another tab, and has to rest there as well.
  pages.subscribe(() => timer && sendSoon())

  const tearOut = (id: string) =>
    pages.change(id, (draft) => {
      const { full = '', tried, base } = draft
      const known = [draft.body, full, tried?.body ?? '', base.body]
      const body = known.find(wordsIn)
      return body
        ? { ...draft, body, full: undefined, tornAt: now() }
        : undefined
    })

  // One that was rubbed out bare when the app was closed has been torn out as well.
  for (const id of pages.drafts())
    if (!wordsIn(pages.shown(id)!.body)) tearOut(id)
  if (pages.toSend().length) timer = setTimeout(send)

  return {
    subscribe: pages.subscribe,
    snapshot: pages.snapshot,
    version: pages.version,
    read: pages.read,
    receive(rows, torn, version) {
      pages.receive(rows, torn, version)
      for (const [id, page] of opened) page.see(pages.shown(id)?.body ?? '')
      goOn()
    },
    open: (id, was) => void opened.set(id, keepFullest(was)),
    write(id, body) {
      const was = pages.shown(id)?.body ?? ''
      if (body === was) return
      const page = opened.get(id) ?? keepFullest(was)
      opened.set(id, page)
      page.see(was)
      page.see(body)
      pages.change(id, (draft) => ({
        ...draft,
        body,
        full: wordsIn(body) ? undefined : page.get(),
        writtenAt: sameWords(body, draft.body) ? draft.writtenAt : now(),
        // The last letters can come in just after it was torn out.
        tornAt: isOut(draft) ? (draft.tornAt ?? now()) : draft.tornAt,
      }))
      isUrgent = false
      sendSoon()
    },
    keepAtFront(id, front) {
      if (!pages.shown(id)) return
      pages.change(id, (draft) => ({ ...draft, front }))
      flush()
    },
    tearOut(id) {
      if (!pages.shown(id)) return
      tearOut(id)
      flush()
    },
    leave(id) {
      opened.delete(id)
      pages.read([id])
      const page = pages.shown(id)
      const isBare = page && !isTorn(page) && !wordsIn(page.body)
      if (isBare) tearOut(id)
      flush()
      return isBare ? pages.shown(id)?.body : undefined
    },
    putBack(id) {
      if (!pages.shown(id)) return
      pages.change(id, (draft) => ({ ...draft, tornAt: null }))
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
