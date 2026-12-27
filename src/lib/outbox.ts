import type { CalendarEvent, ShoppingItem } from '../types'
import type { EventTick } from './eventChecks'
import type { Goal } from './goals'
import type { Reminder } from './reminders'

/**
 * A change that has been applied on screen but may not have reached the server.
 * `prev` and `next` hold only the rows that differ.
 */
export type PlannerChange =
  | { kind: 'calendar'; prev: CalendarEvent[]; next: CalendarEvent[] }
  | { kind: 'shopping'; prev: ShoppingItem[]; next: ShoppingItem[] }
  | { kind: 'goals'; prev: Goal[]; next: Goal[] }
  | { kind: 'reminders'; prev: Reminder[]; next: Reminder[] }
/**
 * Only says that this page has something to send. See notes/saving/save.ts. It must
 * not have rows like the others, as older copies of the app would take them for
 * shopping.
 */
type PageToSend = { kind: 'note'; page: { id: string; name: string } }
export type Change =
  | PlannerChange
  | { kind: 'tick'; prev: EventTick[]; next: EventTick[] }
  | PageToSend

export type OutboxState = {
  pending: number
  /** The last attempt could not reach the server. It will be tried again. */
  waiting: boolean
  /** The server refused a change, so it has been dropped. */
  rejected: string | null
  /** What the database said, when it was written for the person to read. */
  reason?: string
  /** The page this was written on. It is still here, and sent when more is written. */
  kept?: string
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key'> & {
  readonly length: number
}
type Options = {
  prefix: string
  store: Store
  send: (change: Change) => Promise<void>
  /** Runs one tab at a time, so two tabs never replay the same change. */
  exclusive?: (task: () => Promise<void>) => Promise<void>
}

/** Where one person's changes wait on the device, each under a key that starts so. */
export const outboxKey = (userId: string) => 'og:outbox:' + userId + ':'

const RETRY_MS = [3_000, 10_000, 30_000, 60_000, 120_000, 300_000]
/** Unrecognised server errors must not hold up later changes forever. */
const MAX_SERVER_ATTEMPTS = 5
const MIN_SERVER_MS = 15 * 60_000
/** However often someone presses, one attempt in this long is enough. */
const URGENT_MS = 3_000

/** Keep only the rows that changed. Returns null when there is nothing to save. */
export function minimalChange<T extends { id: string }>(
  prev: T[],
  next: T[],
): { prev: T[]; next: T[] } | null {
  const before = new Map(prev.map((row) => [row.id, row]))
  const after = new Map(next.map((row) => [row.id, row]))
  const same = (id: string) => {
    const a = before.get(id)
    const b = after.get(id)
    return a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b))
  }
  const changes = {
    prev: prev.filter((row) => !same(row.id)),
    next: next.filter((row) => !same(row.id)),
  }
  return changes.prev.length || changes.next.length ? changes : null
}

/**
 * Validation, permission and schema errors fail the same way every time.
 * Dropped connections, expired sessions and busy servers do not.
 */
export function isPermanent(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  if (typeof code !== 'string') return false
  return /^(22|23|42|P0)...$/.test(code) || /^PGRST[12]\d\d$/.test(code)
}

/** Full, busy, restarting or read-only databases, stale sessions and gateways. */
export function isTemporary(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  if (typeof code !== 'string') return true
  if (!/^([0-9A-Z]{5}|PGRST\w{3})$/.test(code)) return true
  return /^(08|25|40|53|55|57|58|PGRST[03X])/.test(code)
}

/** Our own database rules explain themselves in plain words. */
function reasonFor(error: unknown) {
  const { code, message } = error as { code?: unknown; message?: unknown }
  return code === 'P0001' && typeof message === 'string' ? message : undefined
}

export function describeChange(change: Change): string {
  const rows =
    change.kind === 'note' ? [change.page] : [...change.next, ...change.prev]
  const name = 'title' in rows[0] ? rows[0].title : rows[0].name
  const count = new Set(rows.map((row) => row.id)).size
  const short = name.length > 40 ? name.slice(0, 39).trimEnd() + '…' : name
  return count > 1 ? `“${short}” and ${count - 1} more` : `“${short}”`
}

/**
 * Sends changes in order and keeps them on the device until the server has them.
 * Storage is the source of truth, so a reload or a second tab picks up the queue.
 */
export function createOutbox({
  prefix,
  store,
  send,
  exclusive = (task) => task(),
}: Options) {
  const memory = new Map<string, Change>()
  const listeners = new Set<() => void>()
  let state: OutboxState = { pending: 0, waiting: false, rejected: null }
  let revision = 0
  let attempts = 0
  let strikes = 0
  let firstStrike = 0
  let lastTry = 0
  let retryAt = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> | undefined

  function keys() {
    const found = [...memory.keys()]
    try {
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i)
        if (key?.startsWith(prefix)) found.push(key)
      }
    } catch {
      /* Storage is unavailable. Changes still queue in memory. */
    }
    return found.sort()
  }
  function read(key: string): Change | null {
    const held = memory.get(key)
    if (held) return held
    try {
      const change = JSON.parse(store.getItem(key) ?? 'null')
      const hasRows = Array.isArray(change?.prev) && Array.isArray(change.next)
      return hasRows || change?.page ? change : null
    } catch {
      return null
    }
  }
  function drop(key: string) {
    memory.delete(key)
    try {
      store.removeItem(key)
    } catch {
      /* Nothing was stored. */
    }
  }
  function update(changes: Partial<OutboxState> = {}) {
    const next = { ...state, ...changes, pending: keys().length }
    if (!next.pending) next.waiting = false
    if (
      next.pending === state.pending &&
      next.waiting === state.waiting &&
      next.rejected === state.rejected &&
      next.reason === state.reason &&
      next.kept === state.kept
    )
      return
    state = next
    for (const listener of listeners) listener()
  }

  const dismiss = () => update({ rejected: null, reason: undefined })
  function retryIn(wait: number) {
    retryAt = Date.now() + wait
    clearTimeout(timer)
    timer = setTimeout(() => {
      retryAt = 0
      void flush()
    }, wait)
  }

  async function drain() {
    for (let key = keys()[0]; key; key = keys()[0]) {
      const change = read(key)
      if (change) {
        lastTry = Date.now()
        try {
          await send(change)
          attempts = strikes = 0
          if (change.kind === 'note' && change.page.id === state.kept) dismiss()
        } catch (error) {
          attempts++
          if (!isTemporary(error) && !strikes++) firstStrike = Date.now()
          const refused =
            isPermanent(error) ||
            (strikes >= MAX_SERVER_ATTEMPTS &&
              Date.now() - firstStrike >= MIN_SERVER_MS)
          if (!refused) {
            // Spread out, so many devices don't all return at the same moment.
            retryIn(
              RETRY_MS[Math.min(attempts, RETRY_MS.length) - 1] *
                (0.8 + Math.random() * 0.4),
            )
            update({ waiting: true })
            return
          }
          attempts = strikes = 0
          drop(key)
          revision++
          update({
            rejected: describeChange(change),
            reason: reasonFor(error),
            kept: change.kind === 'note' ? change.page.id : undefined,
          })
          continue
        }
      }
      drop(key)
      update()
    }
    update({ waiting: false })
  }

  /** Polling waits its turn. `urgent` is for a person or a new connection. */
  function flush(urgent = false): Promise<void> {
    if (running) return running
    // What a person does starts the pauses anew.
    if (urgent) attempts = 0
    const now = Date.now()
    if (state.waiting && now < retryAt) {
      if (!urgent) return Promise.resolve()
      const soon = Math.min(URGENT_MS, lastTry + URGENT_MS - now)
      if (soon > 0) {
        // Only just tried, so the next attempt is brought forward instead.
        if (now + soon < retryAt) retryIn(soon)
        return Promise.resolve()
      }
    }
    clearTimeout(timer)
    running = exclusive(drain)
      // Safari has no lock for a page that is being left. Asking for it again at
      // once would never end, and would keep the next page from starting.
      .catch(() => {
        retryIn(RETRY_MS[0])
        update({ waiting: true })
      })
      .finally(() => {
        running = undefined
        // A change can arrive between the last check and this callback.
        if (!state.waiting && keys().length) void flush()
      })
    return running
  }

  return {
    push(change: Change) {
      // A clock that was put back must not move this ahead of earlier changes.
      const last = keys()
        .at(-1)
        ?.slice(prefix.length, prefix.length + 15)
      const order = Math.max(Date.now(), (Number(last) || 0) + 1)
      const key =
        prefix +
        String(order).padStart(15, '0') +
        Math.random().toString(36).slice(2, 7)
      try {
        store.setItem(key, JSON.stringify(change))
      } catch {
        memory.set(key, change)
      }
      revision++
      update()
      void flush(true)
    },
    flush,
    /** Changes whenever a fetched list could be out of date. */
    revision: () => revision,
    /** Whether this page is waiting or on its way. */
    holds: (id: string) =>
      keys().some((key) => {
        const change = read(key)
        return change?.kind === 'note' && change.page.id === id
      }),
    /** Notice changes queued or sent by another tab. */
    sync() {
      revision++
      update()
    },
    dismiss,
    clear() {
      clearTimeout(timer)
      for (const key of keys()) drop(key)
      revision++
      update({ waiting: false, rejected: null, reason: undefined })
    },
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
export type Outbox = ReturnType<typeof createOutbox>
