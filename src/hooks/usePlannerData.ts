import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { calendarGrid } from '../lib/calendarGrid'
import { toYmd } from '../lib/date'
import { readCache, writeCache } from '../lib/deviceCache'
import type { Goal } from '../lib/goals'
import { fetchGoals } from '../lib/goalsData'
import { moveOldPin } from '../lib/notes/saving/oldPin'
import { notesFor } from '../lib/notes/saving/store'
import { minimalChange, type PlannerChange } from '../lib/outbox'
import { applyChange } from '../lib/planner'
import type { Reminder } from '../lib/reminders'
import { fetchRemindersAndNotes } from '../lib/remindersData'
import { fetchShoppingItems } from '../lib/shopping/database'
import { localPrefs, useSpace } from '../lib/space'
import { remindersBefore } from '../lib/spaceCache'
import { supabase } from '../lib/supabaseClient'
import {
  dashboardRange,
  fetchCalendarEventsForDashboard,
  fetchCalendarEventsForMonth,
  monthRange,
} from '../lib/supabaseData'
import { outboxFor } from '../lib/sync'
import { askVersions, type Part } from '../lib/versions'
import type { CalendarEvent, ShoppingItem } from '../types'

/**
 * A list and the server's version of it. Any change made here clears the
 * version, so the list is always checked against the server's rows afterwards.
 */
type Saved<T> = { rows: T[]; version?: string }
type Agenda = Saved<CalendarEvent> & { start: string; end: string }
type Month = Saved<CalendarEvent> & { key: string }
type Shopping = Saved<ShoppingItem>
export type Resource = 'agenda' | 'month' | 'shopping' | 'goals' | 'notes'

type RowOf<K extends PlannerChange['kind']> = Extract<
  PlannerChange,
  { kind: K }
>['next'][number]

const none: never[] = []

/** The agenda brings this month and the next few with it. */
function isNearby(year: number, month: number) {
  const { start, end } = monthRange(year, month)
  const agenda = dashboardRange()
  return agenda.start <= start && agenda.end >= end
}

/**
 * The calendar, the shopping list, the goals and the reminders. Edits show at
 * once, then travel through the outbox. A fetched list only replaces what is on
 * screen when no change was made while it was loading.
 */
export function usePlannerData(userId: string, year: number, month: number) {
  const outbox = outboxFor(userId)
  const { customize } = useSpace()
  const sync = useSyncExternalStore(outbox.subscribe, outbox.snapshot)
  const monthKey = year + '-' + month
  const [shopping, setShopping] = useState<Shopping | null>(() => {
    const saved = readCache<Shopping | ShoppingItem[]>(userId, 'shopping')
    // Before versions, only the rows were kept.
    return Array.isArray(saved) ? { rows: saved } : saved
  })
  const [agenda, setAgenda] = useState(() =>
    readCache<Agenda>(userId, 'agenda'),
  )
  const [loadedMonth, setLoadedMonth] = useState(() =>
    readCache<Month>(userId, 'month'),
  )
  const [goals, setGoals] = useState(() =>
    readCache<Saved<Goal>>(userId, 'goals'),
  )
  const [reminders, setReminders] = useState<Saved<Reminder> | null>(
    () => readCache(userId, 'reminders') ?? remindersBefore(userId),
  )
  const [failed, setFailed] = useState<Partial<Record<Resource, boolean>>>({})

  const latest = useRef({ shopping, agenda, loadedMonth, goals, reminders })
  useEffect(() => {
    latest.current.shopping = shopping
    if (shopping) writeCache(userId, 'shopping', shopping)
  }, [userId, shopping])
  useEffect(() => {
    latest.current.agenda = agenda
    if (agenda) writeCache(userId, 'agenda', agenda)
  }, [userId, agenda])
  useEffect(() => {
    latest.current.loadedMonth = loadedMonth
    if (loadedMonth) writeCache(userId, 'month', loadedMonth)
  }, [userId, loadedMonth])
  useEffect(() => {
    latest.current.goals = goals
    if (goals) writeCache(userId, 'goals', goals)
  }, [userId, goals])
  useEffect(() => {
    latest.current.reminders = reminders
    if (reminders) writeCache(userId, 'reminders', reminders)
  }, [userId, reminders])

  const load = useCallback(
    async <T>(
      resource: Resource,
      part: Part,
      /** The version on screen, or undefined to load it whatever it is. */
      shown: () => string | undefined,
      read: () => Promise<T>,
      apply: (value: T, version?: string) => void,
      wanted: () => boolean = () => true,
    ) => {
      try {
        for (;;) {
          await outbox.flush()
          // Unsent changes are on screen. Older server rows would hide them.
          if (!wanted() || outbox.snapshot().pending) return
          const revision = outbox.revision()
          const version = (await askVersions(supabase!))?.[part]
          if (!wanted()) return
          if (revision !== outbox.revision()) continue
          if (!version || version !== shown()) {
            const value = await read()
            if (!wanted()) return
            if (revision !== outbox.revision()) continue
            apply(value, version)
          }
          setFailed((prev) => ({ ...prev, [resource]: false }))
          return
        }
      } catch (error) {
        console.error('Could not load ' + resource, error)
        if (wanted()) setFailed((prev) => ({ ...prev, [resource]: true }))
      }
    },
    [outbox],
  )

  const loadMonth = useCallback(
    async (wanted?: () => boolean) => {
      if (isNearby(year, month)) return
      const key = year + '-' + month
      await load(
        'month',
        'calendar',
        () => {
          const saved = latest.current.loadedMonth
          return saved?.key === key ? saved.version : undefined
        },
        () => fetchCalendarEventsForMonth(supabase!, year, month),
        (rows, version) => setLoadedMonth({ key, rows, version }),
        wanted,
      )
    },
    [load, year, month],
  )
  const loadShared = useCallback(
    () =>
      Promise.all([
        load(
          'agenda',
          'calendar',
          () => {
            const saved = latest.current.agenda
            const { start, end } = dashboardRange()
            return saved?.start === start && saved.end === end
              ? saved.version
              : undefined
          },
          () => fetchCalendarEventsForDashboard(supabase!),
          (rows, version) => setAgenda({ ...dashboardRange(), rows, version }),
        ),
        load(
          'shopping',
          'shopping',
          () => latest.current.shopping?.version,
          () => fetchShoppingItems(supabase!),
          (rows, version) => setShopping({ rows, version }),
        ),
        load(
          'goals',
          'goals',
          () => latest.current.goals?.version,
          () => fetchGoals(supabase!),
          (rows, version) => setGoals({ rows, version }),
        ),
        load(
          'notes',
          'notes',
          () => {
            // The pages of the Notes book come with them. That keeps its own
            // copy, and only if both are the same age is there nothing to load.
            const version = latest.current.reminders?.version
            return version === notesFor(userId).version() ? version : undefined
          },
          () => fetchRemindersAndNotes(supabase!),
          ({ reminders, notes, torn }, version) => {
            setReminders({ rows: reminders, version })
            const book = notesFor(userId)
            book.receive(notes, torn, version)
            moveOldPin(localPrefs(userId), customize, notes, book)
          },
        ),
      ]),
    [load, userId, customize],
  )

  useEffect(() => {
    let current = true
    const first = window.setTimeout(() => void loadMonth(() => current))
    return () => {
      current = false
      window.clearTimeout(first)
    }
  }, [loadMonth])
  useEffect(() => {
    const first = window.setTimeout(() => void loadShared())
    return () => window.clearTimeout(first)
  }, [loadShared])

  const refresh = useCallback(async () => {
    await Promise.all([loadMonth(), loadShared()])
  }, [loadMonth, loadShared])

  // Once held or refused changes are resolved, show what the server has.
  const reload = useEffectEvent(() => void refresh())
  const unsettled = sync.waiting || sync.rejected !== null
  useEffect(() => {
    if (unsettled) return () => reload()
  }, [unsettled])
  useEffect(() => {
    if (!sync.rejected) return
    const next = window.setTimeout(reload)
    return () => window.clearTimeout(next)
  }, [sync.rejected])

  // Months in the agenda open at once and still work offline. Whichever list is
  // kept up to date for this month comes first, and the other will do until then.
  const nearby = isNearby(year, month)
  const events = useMemo(() => {
    const { start, end } = calendarGrid(year, month)
    const inAgenda =
      agenda && agenda.start <= toYmd(start) && agenda.end >= toYmd(end)
        ? agenda.rows
        : null
    const alone = loadedMonth?.key === monthKey ? loadedMonth.rows : null
    return nearby ? (inAgenda ?? alone) : (alone ?? inAgenda)
  }, [nearby, agenda, loadedMonth, monthKey, year, month])

  const commit = useCallback(
    (change: PlannerChange) => {
      if (change.kind === 'shopping')
        setShopping((prev) => ({ rows: applyChange(prev?.rows ?? [], change) }))
      else if (change.kind === 'goals')
        setGoals((prev) => prev && { rows: applyChange(prev.rows, change) })
      else if (change.kind === 'reminders')
        setReminders((prev) => ({
          rows: applyChange(prev?.rows ?? [], change),
        }))
      else {
        const changed = <T extends Saved<CalendarEvent>>(prev: T | null) =>
          prev && {
            ...prev,
            rows: applyChange(prev.rows, change),
            version: undefined,
          }
        setLoadedMonth(changed)
        setAgenda(changed)
      }
      outbox.push(change)
    },
    [outbox],
  )

  /** Shows and sends the rows that differ. Null if there are none. */
  function change<K extends PlannerChange['kind']>(
    kind: K,
    prev: RowOf<K>[] | undefined,
    next: RowOf<K>[],
  ) {
    const rows = minimalChange(prev ?? none, next)
    if (!rows) return null
    const change = { kind, ...rows } as PlannerChange
    commit(change)
    return change
  }

  const broken = nearby ? { ...failed, month: failed.agenda } : failed
  const loaded = { agenda, month: events, shopping, goals, notes: reminders }

  return {
    events: events ?? none,
    eventsReady: events !== null,
    agenda: agenda?.rows ?? none,
    agendaReady: agenda !== null,
    shopping: shopping?.rows ?? none,
    /** Nothing was changed here since it was read. */
    shoppingFromServer: shopping?.version !== undefined,
    shoppingReady: shopping !== null,
    goals: goals?.rows ?? none,
    goalsReady: goals !== null,
    /** They were loaded since the app was opened, and nothing here is still unsent. */
    goalsFromServer: goals?.version !== undefined && failed.goals === false,
    reminders: reminders?.rows ?? none,
    remindersReady: reminders !== null,
    failed: broken,
    /** There is an older copy of all that couldn't be loaded. */
    hasSaved: (Object.keys(loaded) as Resource[]).every(
      (part) => !broken[part] || loaded[part],
    ),
    sync,
    refresh,
    commit,
    retry: () => {
      void outbox.flush(true).then(refresh)
    },
    dismissRejected: outbox.dismiss,
    changeEvents: (next: CalendarEvent[]) =>
      change('calendar', events ?? undefined, next),
    changeShopping: (next: ShoppingItem[]) =>
      change('shopping', shopping?.rows, next),
    changeGoals: (next: Goal[]) => change('goals', goals?.rows, next),
    changeReminders: (next: Reminder[]) =>
      change('reminders', reminders?.rows, next),
  }
}
