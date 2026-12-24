import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useSearchParams } from 'react-router-dom'
import { AppHeader } from './components/AppHeader'
import { CalendarBook } from './components/calendar/CalendarBook'
import {
  isPlanBook,
  type OpenBook,
  type OpenTodos,
  type PlanPage,
} from './components/calendar/pages'
import { UpcomingBook } from './components/calendar/UpcomingBook'
import { Icon } from './components/Design'
import { HomeView } from './components/HomeView'
import { PersonalBook } from './components/PersonalBook'
import { PullToRefreshIndicator } from './components/PullToRefreshIndicator'
import { EntryBoard, QuickAdd, type Action } from './components/QuickAdd'
import { ShoppingListView } from './components/ShoppingListView'
import { ShoppingSkeleton } from './components/shopping/ShoppingSkeleton'
import { SyncNotice } from './components/SyncNotice'
import type { Drafts } from './components/WritingLine'
import { useInstallPrompt } from './contexts/InstallPromptContext'
import { useArrival } from './hooks/useArrival'
import { useShoppingMotion } from './hooks/useMotion'
import { usePlannerData } from './hooks/usePlannerData'
import { usePullToRefresh } from './hooks/usePullToRefresh'
import { asksForTodos, bookAt, todosIn, todosOn } from './lib/addresses'
import { parseYmd, toYmd } from './lib/date'
import { readCache, writeCache } from './lib/deviceCache'
import type { PlannerChange } from './lib/outbox'
import { invertChange } from './lib/planner'
import { useSpace } from './lib/space'
import { isAhead } from './lib/upcoming'
import { leftOver, moveToWeek, weekOf } from './lib/weekPlans'
import type { CalendarEvent, ShoppingItem } from './types'

type Undo = {
  id: number
  message: string
  change: PlannerChange
  /** Deleting an event also deletes its ticks. */
  ticks: string[]
}
const UNDO_MS = 7000

export default function OgLifeApp() {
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
  const screen = bookAt(searchParams)
  const requestedDay = searchParams.get('date')
  const pageDate =
    requestedDay && /^\d{4}-\d{2}-\d{2}$/.test(requestedDay)
      ? parseYmd(requestedDay)
      : new Date()
  // Upcoming is one list from today on, wherever in it the page is open.
  const calendarDate =
    screen === 'personal' || screen === 'upcoming' ? new Date() : pageDate
  const turnTo = (page: { screen: string; date: string }) =>
    // Back goes to the book before this one, not through all of its pages.
    setSearchParams(page, { replace: page.screen === screen })
  const openBook: OpenBook = (book, date) =>
    turnTo({ screen: book, date: toYmd(date) })
  const year = calendarDate.getFullYear()
  const month = calendarDate.getMonth()
  const data = usePlannerData(space.me.id, year, month)
  const { shopping, events, sync } = data
  const refreshAll = async () => {
    await Promise.all([space.refresh(true), data.refresh()])
  }

  // Pick up a partner's changes when they join or leave, when the app returns
  // to the foreground, and while a list is being shared in a shop.
  const reload = useEffectEvent(() => {
    if (!document.hidden) void data.refresh()
  })
  const partnerKey = space.partners
    .map((p) => p.id)
    .sort()
    .join(',')
  const lastPartners = useRef<string | null>(null)
  useEffect(() => {
    if (!space.ready || lastPartners.current === partnerKey) return
    if (lastPartners.current !== null) reload()
    lastPartners.current = partnerKey
  }, [partnerKey, space.ready])
  const lastLook = useRef(0)
  const lookAgain = useEffectEvent((every?: number) => {
    const wait = every ?? (screen === 'shopping' ? 20_000 : 90_000)
    if (document.hidden || Date.now() - lastLook.current < wait) return
    lastLook.current = Date.now()
    reload()
  })
  // One clock for every book, so changing books never puts off the next look.
  useEffect(() => {
    lastLook.current = Date.now()
    const visible = () => lookAgain(0)
    document.addEventListener('visibilitychange', visible)
    const timer = window.setInterval(() => lookAgain(), 5_000)
    return () => {
      document.removeEventListener('visibilitychange', visible)
      window.clearInterval(timer)
    }
  }, [])

  // The activity feed is written by the server as each change arrives. Wait
  // until a run of ticks is over, then ask once.
  const refreshActivity = useEffectEvent(() => void space.refreshActivity())
  const saving = sync.pending > 0
  const saved = useRef(false)
  useEffect(() => {
    if (saving) {
      saved.current = true
      return
    }
    if (!saved.current) return
    const id = window.setTimeout(refreshActivity, 3000)
    return () => window.clearTimeout(id)
  }, [saving])

  // Refresh the date, time of day and overdue reminders while the planner is open,
  // and at once when it is opened again, perhaps in another week.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const look = () => setNow(new Date())
    const id = window.setInterval(look, 60_000)
    document.addEventListener('visibilitychange', look)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', look)
    }
  }, [])

  const [undo, setUndo] = useState<Undo | null>(null)
  useEffect(() => {
    if (!undo) return
    const id = window.setTimeout(() => setUndo(null), UNDO_MS)
    return () => clearTimeout(id)
  }, [undo])
  const offerUndo = (
    message: string,
    change: PlannerChange | null,
    ticks: string[] = [],
  ) => setUndo(change && { id: Date.now(), message, change, ticks })

  const handleEventsChange = (next: CalendarEvent[]) => {
    const removed = events.find((e) => !next.some((row) => row.id === e.id))
    const change = data.changeEvents(next)
    if (removed)
      offerUndo(
        removed.title + ' deleted',
        change,
        [...space.ticks].filter((id) => id.startsWith(removed.id)),
      )
    else setUndo(null)
  }

  // What last week ended without, offered wherever this week is shown.
  // A new phone waits for the ticks, or it would offer what is already done.
  const leftovers = space.ticksShared
    ? leftOver(data.agenda, now, space.ticks)
    : []
  const moveLeftovers = () => {
    const change: PlannerChange = {
      kind: 'calendar',
      prev: leftovers,
      next: moveToWeek(leftovers, now),
    }
    data.commit(change)
    offerUndo(
      (leftovers.length === 1
        ? leftovers[0].title
        : leftovers.length + ' to-dos') + ' moved to this week',
      change,
    )
  }

  // Keep the current trip when moving between books or reopening the app.
  const [beforeTrip, setTrip] = useState<Set<string> | null>(() => {
    const saved = readCache<string[]>(space.me.id, 'trip')
    return saved && new Set(saved)
  })
  const setBeforeTrip = (trip: Set<string> | null) => {
    setTrip(trip)
    writeCache(space.me.id, 'trip', trip && [...trip])
  }

  const { root: mainRef, capture } = useShoppingMotion(shopping)
  // A shopping trip starts from what was already bought. Anything put back on
  // the list since then counts towards the trip again.
  const releaseFromTrip = (next: ShoppingItem[]) => {
    if (!beforeTrip) return
    const back = next.filter((i) => !i.purchased && beforeTrip.has(i.id))
    if (!back.length) return
    const previous = new Set(beforeTrip)
    for (const item of back) previous.delete(item.id)
    setBeforeTrip(previous)
  }
  const handleShoppingChange = (next: ShoppingItem[]) => {
    const activeIds = new Set(
      shopping.filter((item) => !item.purchased).map((item) => item.id),
    )
    const kept = new Set(next.map((item) => item.id))
    const removed = shopping.filter((item) => !kept.has(item.id))
    const bought = next.find((item) => item.purchased && activeIds.has(item.id))
    if (
      bought ||
      shopping.length !== next.length ||
      next.some((item) => !item.purchased && !activeIds.has(item.id))
    )
      capture()
    const change = data.changeShopping(next)
    if (bought) offerUndo(bought.name + ' checked off', change)
    else if (removed.length === 1)
      offerUndo(removed[0].name + ' removed', change)
    else setUndo(null)
    releaseFromTrip(next)
  }
  const undoLast = () => {
    if (!undo) return
    const change = invertChange(undo.change)
    if (change.kind === 'shopping') {
      capture()
      releaseFromTrip(change.next)
    }
    data.commit(change)
    if (undo.ticks.length) space.setTicked(undo.ticks, undo.message, true)
    setUndo(null)
    // The button goes, so carry on from the page.
    const page = mainRef.current!
    page.tabIndex = -1
    page.focus({ preventScroll: true })
  }

  const { pullY, refreshing, pulling } = usePullToRefresh({
    scrollRef: mainRef,
    onRefresh: refreshAll,
  })
  // A book starts at the top, also when it is picked while it is open.
  const arrival = useArrival()
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [screen, arrival, mainRef])

  const openTodos: OpenTodos = (date) =>
    turnTo({ screen: todosIn(date, now), ...todosOn(date) })
  /** Turns to what is new. Upcoming may not go that far, but Calendar does. */
  const showAdded = ({ forWeek, eventDate }: CalendarEvent) => {
    const day = parseYmd(eventDate)
    const ahead = screen === 'upcoming' && isAhead(eventDate, toYmd(now))
    if (!forWeek) openBook(ahead ? 'upcoming' : 'calendar', day)
    else if (screen === 'upcoming') openTodos(day)
    else {
      const sameWeek = weekOf(toYmd(pageDate)) === eventDate
      turnTo({ screen, ...todosOn(sameWeek ? pageDate : day) })
    }
  }

  const drafts = useState<Drafts>({})
  const page: PlanPage = {
    date: pageDate,
    forTodos: asksForTodos(searchParams),
    today: now,
    events,
    ready: data.eventsReady,
    loadFailed: !!data.failed.month,
    drafts,
    open: openBook,
    openTodos,
    onChange: handleEventsChange,
  }

  return (
    <div className="app-frame">
      <AppHeader
        key={screen}
        screen={screen}
        date={screen === 'upcoming' ? now : pageDate}
        events={data.agenda}
        items={shopping}
        onAdd={() => setAction(screen === 'notes' ? 'entry' : 'menu')}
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
          calendarReady={data.eventsReady}
          shoppingReady={data.shoppingReady}
          items={shopping}
          shoppingChange={handleShoppingChange}
          addEvent={(event) => {
            handleEventsChange([...events, event])
            if (isPlanBook(screen)) showAdded(event)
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
          <SyncNotice
            sync={sync}
            failed={data.failed}
            hasSaved={data.agendaReady || data.shoppingReady}
            spaceError={space.error}
            retry={() => {
              data.retry()
              void space.refresh()
            }}
            dismiss={data.dismissRejected}
          />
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
              events={data.agenda}
              calendarReady={data.agendaReady && data.eventsReady}
              agendaFailed={!!data.failed.agenda || !!data.failed.month}
              items={shopping}
              shoppingReady={data.shoppingReady}
              inStore={beforeTrip !== null}
              leftovers={leftovers}
              onMoveLeftovers={moveLeftovers}
              onAddEvent={(event) => handleEventsChange([...events, event])}
              onShoppingChange={handleShoppingChange}
              openBook={openBook}
              openTodos={openTodos}
              openShopping={() => setSearchParams({ screen: 'shopping' })}
            />
          ) : screen === 'calendar' ? (
            <CalendarBook {...page} />
          ) : screen === 'upcoming' ? (
            <UpcomingBook
              key={arrival}
              {...page}
              leftovers={leftovers}
              onMoveLeftovers={moveLeftovers}
            />
          ) : !data.shoppingReady ? (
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
        </div>
      </main>
      {undo && (
        <div key={undo.id} role="status" className="undo-toast">
          <Icon name="check" size={18} />
          <span>{undo.message}</span>
          <button onClick={undoLast}>Undo</button>
        </div>
      )}
    </div>
  )
}
