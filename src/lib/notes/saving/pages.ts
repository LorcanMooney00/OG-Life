import { isGuest } from '../../guest/guest'
import { createDevice, type Kept, type Store } from './device'
import { draftOf, newPage, pageOf, tidy, type Draft } from './draft'
import { newsAfter, newsOf, stillNews } from './news'
import { isTorn, rowToNote, rowToTorn } from '../note'
import type { News, NoteRow, NotesState, Page, TornRow } from '../note'
import { arrived, follow, isBefore, rebase } from './rebase'
import { isUnsent, nextStep } from './steps'

const isSame = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b)
const areSame = (a: Page[], b: Page[]) =>
  a.length === b.length && a.every((page, i) => page === b[i])

/** A server throws away what was torn out so long ago. It never had this one. */
const KEPT_MS = 30 * 86_400_000
const isOver = ({ base, tornAt }: Draft) =>
  !base.version && !!tornAt && Date.now() - Date.parse(tornAt) > KEPT_MS

/**
 * The pages of one account on this device: as the server last had them, and on top of
 * that what was done here and is not there yet. For a guest that is all of it, for
 * good, as there is no server that could have it.
 */
export function createPages(me: string, store: Store) {
  const isAlone = isGuest(me)
  const device = createDevice(me, store)
  const listeners = new Set<() => void>()
  let ready = false
  let version: string | undefined
  let known = new Map<string, Page>()
  let news: Record<string, News> = {}
  const drafts = new Map<string, Kept>()
  /** Drafts that found no room on a full device. */
  const inMemory = new Set<string>()
  const made = new WeakMap<Draft, Page>()

  function draftOn(id: string): Draft | undefined {
    const kept = drafts.get(id)
    return kept && 'base' in kept ? kept : undefined
  }
  function shown(id: string): Page | undefined {
    const draft = draftOn(id)
    if (!draft) return known.get(id)
    const page = made.get(draft) ?? pageOf(draft, me)
    made.set(draft, page)
    return page
  }
  function look(): NotesState {
    const ids = [...new Set([...known.keys(), ...drafts.keys()])]
    const pages = ids.flatMap((id) => shown(id) ?? [])
    const unsent = ids.filter((id) => {
      const draft = draftOn(id)
      return draft && (isAlone ? inMemory.has(id) : isUnsent(draft))
    })
    return {
      ready,
      notes: pages.filter((page) => !isTorn(page)),
      torn: pages
        .filter(isTorn)
        .sort((a, b) => Date.parse(b.tornAt) - Date.parse(a.tornAt)),
      news,
      unsent,
      refused: unsent.filter((id) => draftOn(id)?.refused),
    }
  }
  function tell() {
    const now = look()
    if (
      now.ready === state.ready &&
      areSame(now.notes, state.notes) &&
      areSame(now.torn, state.torn) &&
      isSame(
        [now.news, now.unsent, now.refused],
        [state.news, state.unsent, state.refused],
      )
    )
      return
    state = now
    for (const listener of listeners) listener()
  }

  /** A page that is as it was stays the same one, so it need not be drawn again. */
  function reuse(page: Page) {
    const had = known.get(page.id)
    return had && isSame(had, page) ? had : page
  }
  function setNews(id: string, told: News | undefined) {
    if (told === news[id]) return
    news = { ...news }
    if (told) news[id] = told
    else delete news[id]
  }
  function set(id: string, draft: Draft | undefined) {
    drafts.set(id, draft ?? { edits: drafts.get(id)?.edits ?? 0 })
  }
  function keepDraft(id: string) {
    const kept = drafts.get(id)
    if (!kept) return
    if (device.keepDraft(id, kept)) inMemory.delete(id)
    else inMemory.add(id)
  }
  /** First the news. If the app is closed in between, the list only comes again. */
  function keepList() {
    device.keepNews(news)
    device.keepList({ ready, version, pages: [...known.values()] })
  }

  /** The server has this now, and `left` is what it doesn't have yet. */
  function meet(id: string, found: Page | null, left: Draft | undefined) {
    const draft = draftOn(id)
    const told =
      ready && found
        ? newsOf(
            found,
            {
              page: draft?.base.version ? draft.base : known.get(id),
              body: shown(id)?.body,
              news: news[id],
              wroteHere: !!draft && arrived(draft, found) !== undefined,
            },
            me,
          )
        : undefined
    if (found) known.set(id, found)
    else known.delete(id)
    if (draft) set(id, left)
    setNews(id, told && stillNews(told, shown(id)!))
  }

  function takeList(list = device.list()) {
    news = device.news() ?? news
    if (!list) return
    ;({ ready, version } = list)
    known = new Map(list.pages.map((page) => [page.id, reuse(page)]))
  }
  function takeDraft(id: string) {
    const kept = device.draft(id)
    if (!kept) return
    takeList()
    const [mine, page] = [draftOn(id), known.get(id)]
    if (!mine || kept.edits >= mine.edits) {
      drafts.set(id, kept)
      // Another tab wrote this without having heard what the server has now.
      if (!page || !('base' in kept) || kept.base.version >= page.version)
        return
      set(id, follow(kept, page, me))
    } else {
      // Or without having seen the last of what was done here.
      const isTried = 'base' in kept && kept.base.version === mine.base.version
      const draft = isTried ? { ...mine, tried: kept.tried } : mine
      set(id, page ? follow(draft, page, me) : draft)
    }
    keepDraft(id)
  }
  /** Whatever other tabs have written comes first. */
  function catchUp() {
    takeList()
    for (const id of device.drafts()) takeDraft(id)
  }

  catchUp()
  if (!ready) {
    takeList(device.oldList())
    if (ready) keepList()
  }
  for (const [id] of drafts) {
    const [draft, page] = [draftOn(id), known.get(id)]
    if (!draft || isOver(draft)) {
      drafts.delete(id)
      device.forget(id)
      continue
    }
    // What was refused gets another chance. And the app can have been closed after
    // keeping the list and before the draft.
    const again = { ...draft, refused: undefined }
    set(id, page ? follow(again, page, me) : again)
    keepDraft(id)
  }
  let state = look()

  return {
    me,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    snapshot: () => state,
    version: () => version,
    shown,
    drafts: () => [...drafts.keys()].filter(draftOn),
    /** The ids of pages for which the server has something to do. It dates them as they
     * come, so what was written first goes first. */
    toSend() {
      if (isAlone) return []
      const waiting = [...drafts.keys()].flatMap((id) => {
        const draft = draftOn(id)
        return draft && nextStep(draft) ? { id, at: draft.writtenAt } : []
      })
      return waiting
        .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
        .map(({ id }) => id)
    },
    /** Pages of a guest for which there still is no room, so nobody else has them. */
    homeless() {
      if (!isAlone || !inMemory.size) return []
      inMemory.forEach(keepDraft)
      tell()
      return [...inMemory].filter(draftOn)
    },
    /** The newest one, even if another tab wrote it just now. */
    draft(id: string) {
      takeDraft(id)
      tell()
      return draftOn(id)
    },

    receive(rows: NoteRow[], torn: TornRow[], now?: string) {
      catchUp()
      const found = new Map<string, Page>()
      for (const row of torn) found.set(row.id, rowToTorn(row))
      // One that was put back while both lists were read is in both.
      for (const row of rows) found.set(row.id, rowToNote(row))
      for (const id of known.keys()) if (!found.has(id)) known.delete(id)
      for (const [id, row] of found) {
        const had = known.get(id)
        if (had && isBefore(row, had)) continue
        const draft = draftOn(id)
        const page = reuse(row)
        meet(id, page, draft && follow(draft, page, me))
      }
      for (const id in news) if (!shown(id)) setNews(id, undefined)
      ready = true
      version = now
      // First the list. If the app is closed in between, the drafts are still there.
      keepList()
      for (const [id] of drafts) keepDraft(id)
      tell()
    },
    /** The server has answered about one page, which can be nowhere at all. */
    find(id: string, found: Page | null) {
      catchUp()
      const draft = draftOn(id)
      meet(id, found, draft && rebase(draft, found, me))
      version = undefined
      keepList()
      keepDraft(id)
      tell()
    },

    /** What someone does here. Without a draft, nothing is left of it. */
    change(id: string, make: (draft: Draft) => Draft | undefined) {
      const before = shown(id)
      const now = new Date().toISOString()
      const base = known.get(id) ?? newPage(id, me, now)
      const next = make(draftOn(id) ?? draftOf(base))
      const edits = (drafts.get(id)?.edits ?? 0) + 1
      drafts.set(id, { edits })
      set(id, next && tidy({ ...next, refused: undefined, edits }))
      keepDraft(id)
      if (before && news[id]) {
        setNews(id, newsAfter(news[id], before, shown(id)))
        device.keepNews(news)
      }
      tell()
    },
    /** What the sending has to remember. */
    remember(id: string, changes: Pick<Draft, 'tried' | 'refused'>) {
      const draft = draftOn(id)
      if (!draft) return
      set(id, tidy({ ...draft, ...changes }))
      keepDraft(id)
      tell()
    },
    read(ids: string[]) {
      if (!ids.some((id) => news[id])) return
      catchUp()
      for (const id of ids) setNews(id, undefined)
      device.keepNews(news)
      tell()
    },

    /** Another tab has written something, under this key if it is known. */
    catchUp(key?: string) {
      if (key !== undefined && !device.isIn(key)) return
      catchUp()
      tell()
    },
    clear() {
      device.clear()
      ready = false
      version = undefined
      known.clear()
      drafts.clear()
      inMemory.clear()
      news = {}
      tell()
    },
  }
}
export type Pages = ReturnType<typeof createPages>

const all = new Map<string, Pages>()

/** One for each account. */
export function pagesFor(userId: string): Pages {
  const existing = all.get(userId)
  if (existing) return existing
  const pages = createPages(userId, localStorage)
  all.set(userId, pages)
  window.addEventListener('storage', ({ key }) => {
    if (key) pages.catchUp(key)
  })
  return pages
}
