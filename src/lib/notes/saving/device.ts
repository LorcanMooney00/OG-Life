import { cacheKey } from '../../deviceCache'
import type { Draft } from './draft'
import { rowToNote, type News, type NoteRow, type Page } from '../note'

/** The pages as the server last had them, with its own name for that list. */
export type List = {
  ready: boolean
  version?: string
  pages: Page[]
}
type OldRow = NoteRow & { due_at: string | null }
/** A page with nothing left to send only leaves its count. */
export type Kept = Draft | { edits: number }

export type Store = Pick<
  Storage,
  'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'
>

/** On a full device these go, one after the other. Only the news can't be had again. */
const LISTS = [
  'notes',
  'agenda',
  'month',
  'reminders',
  'shopping',
  'goals',
  'news',
]

/** Where one person's drafts are, followed by the id of the page. */
export const draftKey = (me: string) => 'og:draft:' + me + ':'

/**
 * Where one account's pages are kept on this device. The list can be loaded again.
 * Nobody else has what is in the drafts, so each has a key of its own that is written
 * with every letter, stays when someone else signs in, and goes before every list.
 */
export function createDevice(me: string, store: Store) {
  const listKey = cacheKey(me, 'notes')
  const newsKey = cacheKey(me, 'news')
  const prefix = draftKey(me)
  /** As it was read or written here last. */
  const seen = new Map<string, string>()

  function keysWith(start: string) {
    const keys: string[] = []
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i)
      if (key?.startsWith(start)) keys.push(key)
    }
    return keys
  }
  function read<T>(key: string): T | undefined {
    try {
      const text = store.getItem(key)
      if (text === null || text === seen.get(key)) return undefined
      seen.set(key, text)
      return JSON.parse(text)
    } catch {
      return undefined
    }
  }
  function write(key: string, value: unknown) {
    const text = JSON.stringify(value)
    if (text === seen.get(key)) return
    store.setItem(key, text)
    seen.set(key, text)
  }
  function writeIfItFits(key: string, value: unknown) {
    try {
      write(key, value)
    } catch {
      /* The server copy is still available. */
    }
  }
  function remove(key: string) {
    store.removeItem(key)
    seen.delete(key)
  }

  return {
    isIn: (key: string) =>
      key === listKey || key === newsKey || key.startsWith(prefix),
    /** These are undefined when nothing was written there by another tab. */
    list: () => read<List>(listKey),
    /** From before the pages had a book, when they were kept with the reminders. */
    oldList(): List | undefined {
      const saved = read<{ entries?: OldRow[] }>(cacheKey(me, 'space'))
      const rows = saved?.entries?.filter((row) => !row.due_at) ?? []
      return rows.length
        ? { ready: true, pages: rows.map(rowToNote) }
        : undefined
    },
    news: () => read<Record<string, News>>(newsKey),
    draft: (id: string) => read<Kept>(prefix + id),
    /** The ids of all pages with a draft, or with the count that one left. */
    drafts: () => keysWith(prefix).map((key) => key.slice(prefix.length)),
    keepList: (list: List) => writeIfItFits(listKey, list),
    /** By itself, as it can change with every letter on a page that has some. */
    keepNews: (news: Record<string, News>) => writeIfItFits(newsKey, news),
    /** Whether there was room. If not, it is only in memory, and is sent from there. */
    keepDraft(id: string, kept: Kept) {
      for (const list of ['', ...LISTS])
        try {
          if (list) remove(cacheKey(me, list))
          write(prefix + id, kept)
          return true
        } catch {
          /* There is no room yet. */
        }
      return false
    },
    forget: (id: string) => remove(prefix + id),
    clear: () => [listKey, newsKey, ...keysWith(prefix)].forEach(remove),
  }
}
