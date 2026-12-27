import {
  describeChange,
  outboxKey,
  type Change,
  type Outbox,
  type OutboxState,
} from '../outbox'
import { applyChange } from '../planner'
import { isGuest } from './guest'

/** In the order in which a server takes them: a tick needs its plan. */
export const kinds = [
  'calendar',
  'tick',
  'shopping',
  'goals',
  'reminders',
] as const
export type Kind = (typeof kinds)[number]
type RowOf<K extends Kind> = Extract<Change, { kind: K }>['next'][number]
type List<K extends Kind> = { rows: RowOf<K>[]; version: number }

const reason = 'There is no room left on this device.'

const keyOf = (userId: string, kind: Kind) => outboxKey(userId) + kind
/** Whether a list of a guest is kept there. An account has its changes in such a place. */
export function isHeldList(key: string) {
  const start = outboxKey('').slice(0, -1)
  return key.startsWith(start) && isGuest(key.slice(start.length))
}

/**
 * Another window can have changed the rest of a row since this one read it, and nobody
 * else has it. So of a row that is there already, only what was changed goes in.
 */
function changedIn<T extends { id: string }>(
  rows: T[],
  { prev, next }: { prev: T[]; next: T[] },
) {
  const now = new Map(rows.map((row) => [row.id, row]))
  const before = new Map(prev.map((row) => [row.id, row]))
  return next.map((row) => {
    const [is, was] = [now.get(row.id), before.get(row.id)]
    if (!is || !was) return row
    const names = Object.keys({ ...was, ...row }) as (keyof T)[]
    const changed = names.filter(
      (name) => JSON.stringify(row[name]) !== JSON.stringify(was[name]),
    )
    return {
      ...is,
      ...Object.fromEntries(changed.map((name) => [name, row[name]])),
    }
  })
}

/**
 * The outbox of a guest. No server has their lists, so a change is not sent but made
 * here, in the only copy there is. The rows are never loaded anew, so one can be from
 * an older version of the app: whatever a row gains later has to be optional.
 */
export function createHeld(
  userId: string,
  store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
) {
  const listeners = new Set<() => void>()
  let state: OutboxState = { pending: 0, waiting: false, rejected: null }
  let revision = 0

  function list<K extends Kind>(kind: K): List<K> {
    try {
      const saved = JSON.parse(store.getItem(keyOf(userId, kind)) ?? 'null')
      if (Array.isArray(saved?.rows)) return saved
    } catch {
      /* It can't be read, so there is nothing. */
    }
    return { rows: [], version: 0 }
  }
  function tell(changes: Partial<OutboxState>) {
    state = { ...state, ...changes }
    for (const listener of listeners) listener()
  }

  const drop = (kind: Kind) => store.removeItem(keyOf(userId, kind))

  const outbox: Outbox = {
    push(change) {
      // The Notes book keeps its pages itself, and only says when one found no room.
      if (change.kind === 'note')
        return tell({
          rejected: describeChange(change),
          reason,
          kept: change.page.id,
        })
      const { rows, version } = list<Kind>(change.kind)
      const next = changedIn(rows, change)
      const now = {
        rows: applyChange(rows, { ...change, next }),
        version: version + 1,
      }
      revision++
      try {
        store.setItem(keyOf(userId, change.kind), JSON.stringify(now))
      } catch {
        tell({ rejected: describeChange(change), reason, kept: undefined })
      }
    },
    flush: () => Promise.resolve(),
    revision: () => revision,
    holds: () => false,
    sync: () => void revision++,
    dismiss: () => tell({ rejected: null, reason: undefined, kept: undefined }),
    clear() {
      kinds.forEach(drop)
      revision++
    },
    snapshot: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
  return {
    ...outbox,
    rows: <K extends Kind>(kind: K) => list(kind).rows,
    /** Another one after every change, also after one in another tab. */
    version: (kind: Kind) => String(list(kind).version),
    drop,
  }
}
export type Held = ReturnType<typeof createHeld>

const all = new Map<string, Held>()

/** One for each guest, for as long as the page is open. */
export function heldFor(userId: string): Held {
  const existing = all.get(userId)
  if (existing) return existing
  const held = createHeld(userId, localStorage)
  all.set(userId, held)
  return held
}
