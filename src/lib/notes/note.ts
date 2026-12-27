/** A page of the Notes book. */
export type Note = {
  id: string
  creator: string
  createdAt: string
  /** Its lines. See lines.ts. */
  body: string
  /** When each person's words on it last changed, by their id. Ticks don't count. */
  signed: Record<string, string>
  /** Kept at the front of the book, for both. */
  front: boolean
  /** The database counts every change of the body. 0 is a page it doesn't have yet. */
  version: number
}

/** A page that was torn out. It is kept for 30 days. */
export type TornNote = Note & { tornBy: string; tornAt: string }
export type Page = Note | TornNote
export const isTorn = (page: Page): page is TornNote => 'tornBy' in page

/** Something the other person did that has not been seen here yet. */
export type News = {
  by: string
  /**
   * The page as it was here before, or null when all of it is new. Undefined when
   * whose lines are whose can't be told, as this person wrote on it elsewhere too.
   */
  was?: string | null
}

export type NotesState = {
  /** False until the pages have been read for the first time. */
  ready: boolean
  /** With what was written here on top, sent or not. In no order. */
  notes: Note[]
  /** The last one torn out comes first. */
  torn: TornNote[]
  /** By the id of the page. A torn-out page is news when someone else tore it out. */
  news: Record<string, News>
  /** The ids of pages with something that only this device has. Of a guest, who has no
   * more than that, those for which it has no room. */
  unsent: string[]
  /** The ones of those that the server would not have as they are. */
  refused: string[]
}

type Row = {
  id: string
  created_by: string
  created_at: string
  body: string
  /** These come with supabase/notes_book.sql. */
  signed?: Record<string, string>
  front?: boolean
  version?: number
}
export type NoteRow = Row
/** Nobody has torn it out if their account is gone. */
export type TornRow = Row & { torn_by: string | null; torn_at: string }

export const rowToNote = (row: NoteRow): Note => ({
  id: row.id,
  creator: row.created_by,
  createdAt: row.created_at,
  body: row.body,
  signed: row.signed ?? { [row.created_by]: row.created_at },
  front: row.front ?? false,
  // Not one that the server has, so a save looks what is there before it writes.
  version: row.version ?? -1,
})
export const rowToTorn = (row: TornRow): TornNote => ({
  ...rowToNote(row),
  tornBy: row.torn_by ?? '',
  tornAt: row.torn_at,
})

/** When the words on it last changed, which decides its place in the book. */
export const writtenAt = ({ signed }: Note) =>
  Object.values(signed).reduce((a, b) =>
    Date.parse(a) > Date.parse(b) ? a : b,
  )
