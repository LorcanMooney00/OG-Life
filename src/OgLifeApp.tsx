import { useShoppingMotion } from './hooks/useMotion'
import { Icon } from './components/Design'
import {
  useEffectEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSpace } from './lib/space'
import { EntryBoard, QuickAdd, type Action } from './components/QuickAdd'
import { PersonalBook } from './components/PersonalBook'
import { HomeView } from './components/HomeView'
import { CalendarView } from './components/CalendarView'
import { AppHeader, type Screen } from './components/AppHeader'
import { usePullToRefresh } from './hooks/usePullToRefresh'
import { ShoppingListView } from './components/ShoppingListView'
import { CalendarSkeleton, ShoppingSkeleton } from './components/Skeletons'
import { PullToRefreshIndicator } from './components/PullToRefreshIndicator'
import { useInstallPrompt } from './contexts/InstallPromptContext'
import { useAuth } from './lib/auth'
import { parseYmd, toYmd } from './lib/date'
import {
  fetchCalendarEventsForDashboard,
  fetchCalendarEventsForMonth,
  fetchShoppingItems,
  persistCalendarChange,
  persistShoppingChange,
} from './lib/supabaseData'
import { supabase } from './lib/supabaseClient'
import type { CalendarEvent, ShoppingItem } from './types'

export default function OgLifeApp() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    deferred,
    promptInstall,
    dismissDeferred,
    installMessage,
    clearInstallMessage,
  } = useInstallPrompt()
  const space = useSpace()
  const [action, setAction] = useState<Action | null>(() =>
    searchParams.has('add') ? 'menu' : null,
  )
  const tab = searchParams.get('screen')
  const screen: Screen =
    tab === 'calendar' ||
    tab === 'shopping' ||
    tab === 'notes' ||
    tab === 'personal'
      ? tab
      : 'home'
  const requestedDay = searchParams.get('date')
  const pageDate =
    requestedDay && /^\d{4}-\d{2}-\d{2}$/.test(requestedDay)
      ? parseYmd(requestedDay)
      : new Date()
  const calendarDate = screen === 'personal' ? new Date() : pageDate
  const openCalendar = (date: Date, view = 'Day') =>
    setSearchParams({ screen: 'calendar', date: toYmd(date), view })
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [dashboardEvents, setDashboardEvents] = useState<CalendarEvent[]>([])
  const [shopping, setShopping] = useState<ShoppingItem[]>([])
  const year = calendarDate.getFullYear()
  const month = calendarDate.getMonth()
  const [loadedMonth, setLoadedMonth] = useState<string | null>(null)
  const [syncNote, setSyncNote] = useState<string | null>(null)
  // Per-resource initial-load flags: drive the skeleton placeholders. We only
  // show a skeleton on the first load. Calendar keeps the grid interactive
  // while a new month loads, hiding event rows until the range matches.
  const [shoppingLoaded, setShoppingLoaded] = useState(false)
  const [eventsLoaded, setEventsLoaded] = useState(false)
  const [agendaStatus, setAgendaStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading')
  const userId = user?.id
  const pendingCalendar = useRef(Promise.resolve())
  const pendingShopping = useRef(Promise.resolve())
  const visibleMonthRequest = useRef(0)

  useEffect(() => {
    if (!supabase || !userId) return

    const client = supabase
    const request = ++visibleMonthRequest.current
    let cancelled = false
    ;(async () => {
      try {
        // A Home quick-add can finish while a different month is loading.
        // Retry that read so the pending write never leaves the grid unready.
        while (!cancelled && request === visibleMonthRequest.current) {
          const writes = pendingCalendar.current
          await writes
          if (cancelled || request !== visibleMonthRequest.current) return
          const evs = await fetchCalendarEventsForMonth(client, year, month)
          if (cancelled || request !== visibleMonthRequest.current) return
          if (writes !== pendingCalendar.current) continue
          setEvents(evs)
          setLoadedMonth(year + '-' + month)
          break
        }
      } catch (e) {
        console.error(e)
        if (!cancelled)
          setSyncNote('Could not load calendar. Check your connection.')
      } finally {
        if (!cancelled) setEventsLoaded(true)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId, year, month])

  useEffect(() => {
    if (!supabase || !userId) return

    let cancelled = false
    ;(async () => {
      try {
        const items = await fetchShoppingItems(supabase)
        if (!cancelled) setShopping(items)
      } catch (e) {
        console.error(e)
        if (!cancelled) setSyncNote('Could not load shopping list.')
      } finally {
        if (!cancelled) setShoppingLoaded(true)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId])

  useEffect(() => {
    if (!supabase || !userId) return

    let cancelled = false
    ;(async () => {
      try {
        const evs = await fetchCalendarEventsForDashboard(supabase)
        if (!cancelled) {
          setDashboardEvents(evs)
          setAgendaStatus('ready')
        }
      } catch (e) {
        console.error(e)
        if (!cancelled) {
          setAgendaStatus('error')
          setSyncNote('Could not load your agenda.')
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId])

  const refreshAll = async (includeSpace = true) => {
    const client = supabase
    if (!client || !userId) return
    const calendarWrites = pendingCalendar.current
    const shoppingWrites = pendingShopping.current
    const request = ++visibleMonthRequest.current
    await Promise.all([calendarWrites, shoppingWrites])
    const results = await Promise.allSettled([
      includeSpace ? space.refresh() : undefined,
      fetchCalendarEventsForMonth(client, year, month).then((rows) => {
        if (
          request === visibleMonthRequest.current &&
          calendarWrites === pendingCalendar.current
        ) {
          setEvents(rows)
          setLoadedMonth(year + '-' + month)
        }
      }),
      fetchCalendarEventsForDashboard(client).then((rows) => {
        if (calendarWrites === pendingCalendar.current) {
          setDashboardEvents(rows)
          setAgendaStatus('ready')
        }
      }),
      fetchShoppingItems(client).then((rows) => {
        if (shoppingWrites === pendingShopping.current) setShopping(rows)
      }),
    ])
    if (
      calendarWrites === pendingCalendar.current &&
      shoppingWrites === pendingShopping.current
    ) {
      setSyncNote(
        results.some((result) => result.status === 'rejected')
          ? 'Could not refresh everything. Check your connection.'
          : null,
      )
    }
  }

  // Refresh linked rows when a partner accepts or leaves, even when Home stays open.
  const partnerKey = space.partners
    .map((p) => p.id)
    .sort()
    .join(',')
  const lastPartners = useRef<string | null>(null)
  const reloadLinked = useEffectEvent(() => {
    void refreshAll(false)
  })
  useEffect(() => {
    if (space.ready && lastPartners.current !== partnerKey) {
      if (lastPartners.current !== null) reloadLinked()
      lastPartners.current = partnerKey
    }
    const visible = () => {
      if (!document.hidden) reloadLinked()
    }
    document.addEventListener('visibilitychange', visible)
    return () => document.removeEventListener('visibilitychange', visible)
  }, [partnerKey, space.ready])

  const logTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(logTimer.current), [])
  const refreshActivity = () => {
    window.clearTimeout(logTimer.current)
    logTimer.current = window.setTimeout(space.refresh, 600)
  }
  const handleEventsChange = (next: CalendarEvent[]) => {
    const client = supabase
    if (!client || !userId) return
    setEvents(next)
    pendingCalendar.current = pendingCalendar.current
      .then(() => persistCalendarChange(client, userId, events, next))
      .then(() => fetchCalendarEventsForDashboard(client))
      .then(setDashboardEvents)
      .then(refreshActivity)
      .catch(() =>
        setSyncNote(
          'Could not sync your calendar. Refresh to reload saved events.',
        ),
      )
  }

  // Keep the current trip when moving between Home, Calendar and Shopping.
  const [beforeTrip, setBeforeTrip] = useState<Set<string> | null>(null)
  const [undoItem, setUndoItem] = useState<ShoppingItem | null>(null)
  useEffect(() => {
    if (!undoItem) return
    const id = window.setTimeout(() => setUndoItem(null), 5500)
    return () => clearTimeout(id)
  }, [undoItem])

  const { root: mainRef, capture } = useShoppingMotion(shopping)
  const handleShoppingChange = (next: ShoppingItem[]) => {
    const client = supabase
    if (!client || !userId) return
    const activeIds = new Set(
      shopping.filter((item) => !item.purchased).map((item) => item.id),
    )
    const bought = next.find((item) => item.purchased && activeIds.has(item.id))
    if (
      bought ||
      shopping.length !== next.length ||
      next.some((item) => !item.purchased && !activeIds.has(item.id))
    )
      capture()
    setUndoItem(bought ?? null)
    setShopping(next)
    if (
      beforeTrip &&
      next.some((item) => !item.purchased && beforeTrip.has(item.id))
    ) {
      const previous = new Set(beforeTrip)
      for (const item of next) if (!item.purchased) previous.delete(item.id)
      setBeforeTrip(previous)
    }
    // Keep rapid checkoffs, undo, and reordering in the same order on the server.
    pendingShopping.current = pendingShopping.current
      .then(() => persistShoppingChange(client, userId, shopping, next))
      .then(refreshActivity)
      .catch(() =>
        setSyncNote(
          'Could not save your shopping list. Refresh to reload saved items.',
        ),
      )
  }

  // Refresh the date, time of day and overdue reminders while the planner is open.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const { pullY, refreshing, pulling } = usePullToRefresh({
    scrollRef: mainRef,
    enabled: Boolean(userId),
    onRefresh: refreshAll,
  })
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [screen, mainRef])

  return (
    <div className="app-frame">
      <AppHeader
        key={screen}
        screen={screen}
        date={pageDate}
        events={dashboardEvents}
        items={shopping}
        onAdd={screen === 'personal' ? undefined : () => setAction('menu')}
      />
      {action && (
        <QuickAdd
          key={action}
          action={action}
          setAction={(next) => {
            setAction(next)
            if (searchParams.has('add')) setSearchParams({}, { replace: true })
          }}
          date={calendarDate}
          calendarReady={eventsLoaded && loadedMonth === year + '-' + month}
          shoppingReady={shoppingLoaded}
          items={shopping}
          shoppingChange={handleShoppingChange}
          addEvent={(event) => {
            handleEventsChange([...events, event])
            if (screen === 'calendar')
              setSearchParams(
                {
                  screen: 'calendar',
                  date: event.eventDate,
                  view: searchParams.get('view') ?? 'Month',
                },
                { replace: true },
              )
          }}
        />
      )}
      <main ref={mainRef} className="app-scroll">
        <PullToRefreshIndicator
          pullY={pullY}
          refreshing={refreshing}
          pulling={pulling}
        />
        <div
          data-pulling={pulling || undefined}
          className="workspace"
          style={{
            transform:
              pullY || refreshing
                ? `translateY(${refreshing ? 36 : pullY}px)`
                : undefined,
          }}
        >
          {space.error && (
            <div className="notice error install" role="alert">
              {space.error}
              <button onClick={() => void space.refresh()}>Retry</button>
            </div>
          )}
          {syncNote && (
            <div className="notice error install" role="alert">
              {syncNote}
              <button onClick={() => void refreshAll()}>Refresh</button>
            </div>
          )}
          {deferred && (
            <div className="notice install">
              <span>Add OG Life to your home screen.</span>
              <button onClick={() => void promptInstall()}>Install</button>
              <button onClick={dismissDeferred}>Not now</button>
            </div>
          )}
          {installMessage && (
            <div className="notice install">
              {installMessage}
              <button onClick={clearInstallMessage}>Dismiss</button>
            </div>
          )}
          {screen === 'personal' ? (
            <PersonalBook
              date={pageDate}
              today={now}
              select={(date) =>
                setSearchParams(
                  { screen: 'personal', date: toYmd(date) },
                  { replace: true },
                )
              }
            />
          ) : screen === 'notes' ? (
            <EntryBoard
              key={searchParams.get('entry')}
              now={now}
              create={setAction}
              full
            />
          ) : screen === 'home' ? (
            <HomeView
              create={setAction}
              today={now}
              events={dashboardEvents}
              calendarReady={agendaStatus === 'ready' && eventsLoaded}
              agendaFailed={agendaStatus === 'error'}
              items={shopping}
              shoppingReady={shoppingLoaded}
              inStore={beforeTrip !== null}
              onAddEvent={(event) => handleEventsChange([...events, event])}
              onShoppingChange={handleShoppingChange}
              openCalendar={openCalendar}
              openShopping={() => setSearchParams({ screen: 'shopping' })}
            />
          ) : (
            <>
              {screen === 'calendar' ? (
                !eventsLoaded ? (
                  <CalendarSkeleton />
                ) : (
                  <CalendarView
                    selected={calendarDate}
                    requestedView={searchParams.get('view')}
                    onSelect={(
                      date,
                      view = searchParams.get('view') ?? 'Month',
                    ) =>
                      setSearchParams(
                        { screen: 'calendar', date: toYmd(date), view },
                        { replace: true },
                      )
                    }
                    ready={loadedMonth === year + '-' + month}
                    loadFailed={!!syncNote}
                    events={events}
                    onChange={handleEventsChange}
                  />
                )
              ) : !shoppingLoaded ? (
                <ShoppingSkeleton />
              ) : (
                <ShoppingListView
                  onCloseIndexed={() =>
                    setSearchParams({ screen: 'shopping' }, { replace: true })
                  }
                  focusItem={searchParams.get('item')}
                  items={shopping}
                  beforeTrip={beforeTrip}
                  onTripChange={setBeforeTrip}
                  onChange={handleShoppingChange}
                />
              )}
            </>
          )}
        </div>
      </main>
      {undoItem && (
        <div key={undoItem.id} role="status" className="undo-toast">
          <Icon name="check" size={18} />
          <span>{undoItem.name} checked off</span>
          <button
            onClick={() =>
              handleShoppingChange(
                shopping.map((item) =>
                  item.id === undoItem.id
                    ? { ...item, purchased: false }
                    : item,
                ),
              )
            }
          >
            Undo
          </button>
        </div>
      )}
    </div>
  )
}
