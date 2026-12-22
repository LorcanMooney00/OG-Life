import type { CalendarEvent, ShoppingItem } from '../types'
import type { EventTick } from './eventChecks'

/**
 * A change that has been applied on screen but may not have reached the server.
 * `prev` and `next` hold only the rows that differ.
 */
export type PlannerChange =
  | { kind: 'calendar'; prev: CalendarEvent[]; next: CalendarEvent[] }
  | { kind: 'shopping'; prev: ShoppingItem[]; next: ShoppingItem[] }
export type Change =
  PlannerChange | { kind: 'tick'; prev: EventTick[]; next: EventTick[] }

export type OutboxState = {
  pending: number
  /** The last attempt could not reach the server. It will be tried again. */
  waiting: boolean
  /** The server refused a change, so it has been dropped. */
  rejected: string | null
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

const RETRY_MS = [3_000, 10_000, 30_000, 60_000]
/** Unrecognised server errors must not hold up later changes forever. */
const MAX_SERVER_ATTEMPTS = 5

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

function hasServerCode(error: unknown) {
  return !!(error as { code?: unknown } | null)?.code
}

export function describeChange(change: Change): string {
  const row = change.next[0] ?? change.prev[0]
  const name = 'title' in row ? row.title : row.name
  const count = new Set([...change.prev, ...change.next].map((r) => r.id)).size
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
  let sequence = 0
  let attempts = 0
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
      return Array.isArray(change?.prev) && Array.isArray(change?.next)
        ? change
        : null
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
      next.rejected === state.rejected
    )
      return
    state = next
    for (const listener of listeners) listener()
  }

  async function drain() {
    for (let key = keys()[0]; key; key = keys()[0]) {
      const change = read(key)
      if (change) {
        try {
          await send(change)
          attempts = 0
        } catch (error) {
          attempts++
          const refused =
            isPermanent(error) ||
            (hasServerCode(error) && attempts >= MAX_SERVER_ATTEMPTS)
          if (!refused) {
            timer = setTimeout(
              () => void flush(),
              RETRY_MS[Math.min(attempts, RETRY_MS.length) - 1],
            )
            update({ waiting: true })
            return
          }
          attempts = 0
          drop(key)
          revision++
          update({ rejected: describeChange(change) })
          continue
        }
      }
      drop(key)
      update()
    }
    update({ waiting: false })
  }

  function flush(): Promise<void> {
    if (running) return running
    clearTimeout(timer)
    running = exclusive(drain).finally(() => {
      running = undefined
      // A change can arrive between the last check and this callback.
      if (!state.waiting && keys().length) void flush()
    })
    return running
  }

  return {
    push(change: Change) {
      const order =
        String(Date.now()).padStart(15, '0') +
        String(sequence++ % 1e6).padStart(6, '0')
      const key = prefix + order + Math.random().toString(36).slice(2, 7)
      try {
        store.setItem(key, JSON.stringify(change))
      } catch {
        memory.set(key, change)
      }
      revision++
      update()
      void flush()
    },
    flush,
    /** Changes whenever a fetched list could be out of date. */
    revision: () => revision,
    /** Notice changes queued or sent by another tab. */
    sync: () => update(),
    dismiss: () => update({ rejected: null }),
    clear() {
      clearTimeout(timer)
      for (const key of keys()) drop(key)
      revision++
      update({ waiting: false, rejected: null })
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
