import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import { calendarGrid } from '../lib/calendarGrid'
import { toYmd } from '../lib/date'
import { readCache, writeCache } from '../lib/deviceCache'
import { minimalChange, type PlannerChange } from '../lib/outbox'
import { applyChange } from '../lib/planner'
import { supabase } from '../lib/supabaseClient'
import {
  dashboardRange,
  fetchCalendarEventsForDashboard,
  fetchCalendarEventsForMonth,
  fetchShoppingItems,
} from '../lib/supabaseData'
import { outboxFor } from '../lib/sync'
import type { CalendarEvent, ShoppingItem } from '../types'

type Agenda = { start: string; end: string; rows: CalendarEvent[] }
type Month = { key: string; rows: CalendarEvent[] }
export type Resource = 'agenda' | 'month' | 'shopping'

const none: never[] = []

/**
 * The shared calendar and shopping list. Edits show at once, then travel
 * through the outbox. A fetched list only replaces what is on screen when no
 * change was made while it was loading.
 */
export function usePlannerData(userId: string, year: number, month: number) {
  const outbox = outboxFor(userId)
  const sync = useSyncExternalStore(outbox.subscribe, outbox.snapshot)
  const monthKey = year + '-' + month
  const [shopping, setShopping] = useState(() =>
    readCache<ShoppingItem[]>(userId, 'shopping'),
  )
  const [agenda, setAgenda] = useState(() =>
    readCache<Agenda>(userId, 'agenda'),
  )
  const [loadedMonth, setLoadedMonth] = useState(() =>
    readCache<Month>(userId, 'month'),
  )
  const [failed, setFailed] = useState<Partial<Record<Resource, boolean>>>({})

  useEffect(() => {
    if (shopping) writeCache(userId, 'shopping', shopping)
  }, [userId, shopping])
  useEffect(() => {
    if (agenda) writeCache(userId, 'agenda', agenda)
  }, [userId, agenda])
  useEffect(() => {
    if (loadedMonth) writeCache(userId, 'month', loadedMonth)
  }, [userId, loadedMonth])

  const load = useCallback(
    async <T>(
      resource: Resource,
      read: () => Promise<T>,
      apply: (value: T) => void,
      wanted: () => boolean = () => true,
    ) => {
      try {
        for (;;) {
          await outbox.flush()
          // Unsent changes are on screen. Older server rows would hide them.
          if (!wanted() || outbox.snapshot().pending) return
          const revision = outbox.revision()
          const value = await read()
          if (!wanted()) return
          if (revision !== outbox.revision()) continue
          apply(value)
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
    (wanted?: () => boolean) =>
      load(
        'month',
        () => fetchCalendarEventsForMonth(supabase!, year, month),
        (rows) => setLoadedMonth({ key: year + '-' + month, rows }),
        wanted,
      ),
    [load, year, month],
  )
  const loadShared = useCallback(
    () =>
      Promise.all([
        load(
          'agenda',
          () => fetchCalendarEventsForDashboard(supabase!),
          (rows) => setAgenda({ ...dashboardRange(), rows }),
        ),
        load('shopping', () => fetchShoppingItems(supabase!), setShopping),
      ]),
    [load],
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

  // The agenda already covers the next few months, so most of them open at
  // once and still work offline.
  const events = useMemo(() => {
    if (loadedMonth?.key === monthKey) return loadedMonth.rows
    const { start, end } = calendarGrid(year, month)
    return agenda && agenda.start <= toYmd(start) && agenda.end >= toYmd(end)
      ? agenda.rows
      : null
  }, [loadedMonth, monthKey, agenda, year, month])

  const commit = useCallback(
    (change: PlannerChange) => {
      if (change.kind === 'shopping')
        setShopping((rows) => applyChange(rows ?? [], change))
      else {
        setLoadedMonth(
          (prev) => prev && { ...prev, rows: applyChange(prev.rows, change) },
        )
        setAgenda(
          (prev) => prev && { ...prev, rows: applyChange(prev.rows, change) },
        )
      }
      outbox.push(change)
    },
    [outbox],
  )

  return {
    events: events ?? none,
    eventsReady: events !== null,
    agenda: agenda?.rows ?? none,
    agendaReady: agenda !== null,
    shopping: shopping ?? none,
    shoppingReady: shopping !== null,
    failed,
    sync,
    refresh,
    commit,
    retry: () => {
      void outbox.flush()
      void refresh()
    },
    dismissRejected: outbox.dismiss,
    changeEvents(next: CalendarEvent[]): PlannerChange | null {
      const rows = minimalChange(events ?? none, next)
      if (!rows) return null
      const change: PlannerChange = { kind: 'calendar', ...rows }
      commit(change)
      return change
    },
    changeShopping(next: ShoppingItem[]): PlannerChange | null {
      const rows = minimalChange(shopping ?? none, next)
      if (!rows) return null
      const change: PlannerChange = { kind: 'shopping', ...rows }
      commit(change)
      return change
    },
  }
}
