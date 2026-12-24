import { linesOf, hasWords } from './lines'
import {
  rowToNote,
  type Note,
  type NoteRow,
  type NotesState,
  type TornNote,
  type TornRow,
} from './note'

/** The pages of one account, with what was written here already on them. */
export type Notes = {
  subscribe: (listener: () => void) => () => void
  snapshot: () => NotesState
  /** What the server has now. `version` is what it calls that list. */
  receive: (rows: NoteRow[], torn: TornRow[], version?: string) => void
  /** The list that was received, or undefined once something was changed here. */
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

/** A stand-in that only remembers, until the real one is here. */
function rememberNotes(me: string): Notes {
  const listeners = new Set<() => void>()
  let known: string | undefined
  let state: NotesState = {
    ready: false,
    notes: [],
    torn: [],
    news: {},
    unsent: [],
  }
  function show(changes: Partial<NotesState>) {
    state = { ...state, ...changes }
    for (const listener of listeners) listener()
  }
  const now = () => new Date().toISOString()
  function change(id: string, make: (note: Note) => Note) {
    show({ notes: state.notes.map((n) => (n.id === id ? make(n) : n)) })
  }
  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    snapshot: () => state,
    receive(rows, torn, version) {
      known = version
      show({
        ready: true,
        notes: rows.map(rowToNote),
        torn: torn.map((row) => ({
          ...rowToNote(row),
          tornBy: row.torn_by,
          tornAt: row.torn_at,
        })),
      })
    },
    version: () => known,
    write(id, body) {
      if (state.notes.some((note) => note.id === id))
        return change(id, (note) => ({
          ...note,
          body,
          signed: { ...note.signed, [me]: now() },
        }))
      const note: Note = {
        id,
        creator: me,
        createdAt: now(),
        body,
        signed: { [me]: now() },
        front: false,
        version: 0,
      }
      show({ notes: [note, ...state.notes] })
    },
    keepAtFront: (id, front) => change(id, (note) => ({ ...note, front })),
    tearOut(id, words) {
      const note = state.notes.find((n) => n.id === id)
      if (!note) return
      const body = words ?? note.body
      const page: TornNote = { ...note, body, tornBy: me, tornAt: now() }
      show({
        notes: state.notes.filter((n) => n.id !== id),
        torn: linesOf(body).some(hasWords) ? [page, ...state.torn] : state.torn,
      })
    },
    putBack(id) {
      const page = state.torn.find((n) => n.id === id)
      if (!page) return
      show({
        notes: [page, ...state.notes],
        torn: state.torn.filter((n) => n.id !== id),
      })
    },
    read(ids) {
      const news = { ...state.news }
      for (const id of ids) delete news[id]
      show({ news })
    },
    flush() {},
  }
}

const stores = new Map<string, Notes>()

/** One for each account. It outlives the page that is open. */
export function notesFor(userId: string): Notes {
  const existing = stores.get(userId)
  if (existing) return existing
  const notes = rememberNotes(userId)
  stores.set(userId, notes)
  return notes
}
