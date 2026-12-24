import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useSearchParams } from 'react-router-dom'
import { AppHeader, type HeaderHandle } from './components/AppHeader'
import { CalendarBook } from './components/calendar/CalendarBook'
import { isPlanBook, type PlanPage } from './components/calendar/pages'
import { UpcomingBook } from './components/calendar/UpcomingBook'
import { useIntoView } from './components/calendar/useIntoView'
import { GoalsBook } from './components/goals/GoalsBook'
import { HomeView } from './components/HomeView'
import { NotesBook } from './components/notes/NotesBook'
import { useFeed } from './components/notes/useFeed'
import { PullToRefreshIndicator } from './components/PullToRefreshIndicator'
import { QuickAdd, type Action } from './components/QuickAdd'
import { ShoppingBook } from './components/shopping/ShoppingBook'
import { ShoppingSkeleton } from './components/shopping/ShoppingSkeleton'
import { SyncNotice } from './components/SyncNotice'
import { useUndoSlip } from './components/useUndoSlip'
import type { Drafts } from './components/WritingLine'
import { useInstallPrompt } from './contexts/InstallPromptContext'
import { useArrival } from './hooks/useArrival'
import { useShoppingMotion } from './hooks/useMotion'
import { useNow } from './hooks/useNow'
import { usePages } from './hooks/usePages'
import { usePlannerData } from './hooks/usePlannerData'
import { usePullToRefresh } from './hooks/usePullToRefresh'
import { onOverview } from './lib/comingSoon'
import { dayToShow, type Goal } from './lib/goals'
import type { PlannerChange } from './lib/outbox'
import { useSpace } from './lib/space'
import { leftOver, moveToWeek } from './lib/weekPlans'
import type { CalendarEvent, ShoppingItem } from './types'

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
  /** The goal that was written last from the + menu. */
  const [added, setAdded] = useState<string>()
  const now = useNow()
  const {
    screen,
    date: pageDate,
    forTodos,
    openBook,
    openTodos,
    showAdded,
  } = usePages(now)
  // Upcoming is one list from today on, wherever in it the page is open.
  const calendarDate =
    screen === 'goals' || screen === 'upcoming' ? new Date() : pageDate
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

  const { root: mainRef, capture } = useShoppingMotion(shopping)
  const { commit } = data
  const undo = useUndoSlip({ page: mainRef, commit, capture })

  const handleEventsChange = (next: CalendarEvent[]) => {
    const removed = events.find((e) => !next.some((row) => row.id === e.id))
    const change = data.changeEvents(next)
    if (removed)
      undo.offer(
        removed.title + ' deleted',
        change,
        [...space.ticks].filter((id) => id.startsWith(removed.id)),
      )
    else undo.clear()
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
    commit(change)
    undo.offer(
      (leftovers.length === 1
        ? leftovers[0].title
        : leftovers.length + ' to-dos') + ' moved to this week',
      change,
    )
  }

  const handleGoalsChange = (next: Goal[], undoWords?: string) => {
    const change = data.changeGoals(next)
    if (undoWords) undo.offer(undoWords, change)
    else undo.clear()
  }

  /** With words for the slip that offers Undo, where a change needs one. */
  const handleShoppingChange = (next: ShoppingItem[], undoWords?: string) => {
    capture()
    const change = data.changeShopping(next)
    if (undoWords) undo.offer(undoWords, change)
    else undo.clear()
  }

  const { pullY, refreshing, pulling } = usePullToRefresh({
    scrollRef: mainRef,
    onRefresh: refreshAll,
  })
  // A book starts at the top, also when it is picked while it is open. Notes knows
  // where its contents were left.
  const arrival = useArrival()
  const opened = screen === 'notes' ? '' : arrival
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [screen, opened, mainRef])
  const bring = useIntoView(mainRef)

  useFeed()
  const header = useRef<HeaderHandle>(null)
  const [savedNote, setSavedNote] = useState<string>()

  // Half-written words are kept while other books are looked at.
  const drafts = useState<Drafts>({})
  const jotted = useState('')
  const page: PlanPage = {
    date: pageDate,
    forTodos,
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
        ref={header}
        screen={screen}
        date={screen === 'upcoming' ? now : pageDate}
        events={data.agenda}
        items={shopping}
        goals={data.goals}
        onAdd={() => setAction('menu')}
        savedNote={savedNote}
      />
      {action && (
        <QuickAdd
          key={action}
          action={action}
          setAction={(next) => {
            setAction(next)
            if (searchParams.has('add')) setSearchParams({}, { replace: true })
          }}
          date={screen === 'upcoming' ? now : pageDate}
          calendarReady={data.eventsReady}
          shoppingReady={data.shoppingReady}
          goalsReady={data.goalsReady}
          items={shopping}
          shoppingChange={handleShoppingChange}
          jotted={jotted}
          addEvent={(event) => {
            handleEventsChange([...events, event])
            if (isPlanBook(screen)) showAdded(event)
          }}
          addGoal={(goal) => {
            handleGoalsChange([...data.goals, goal])
            setAdded(goal.id)
            bring(`[data-plan='${goal.id}']`)
            const isHere =
              screen === 'home'
                ? onOverview(goal, now)
                : screen === 'goals' &&
                  dayToShow(goal, pageDate, now) === pageDate
            if (!isHere) openBook('goals', dayToShow(goal, now, now))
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
            hasSaved={
              data.failed.goals
                ? data.goalsReady
                : data.agendaReady || data.shoppingReady
            }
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
          {screen === 'goals' ? (
            <GoalsBook
              goals={data.goals}
              ready={data.goalsReady}
              failed={!!data.failed.goals}
              date={pageDate}
              today={now}
              drafts={drafts}
              select={(date) => openBook('goals', date)}
              bring={bring}
              onChange={handleGoalsChange}
            />
          ) : screen === 'notes' ? (
            <NotesBook
              failed={!!space.error}
              onSaved={setSavedNote}
              offerPutBack={undo.offerPutBack}
              lookEverywhere={(words) => header.current!.lookFor(words)}
            />
          ) : screen === 'home' ? (
            <HomeView
              create={setAction}
              added={added}
              today={now}
              events={data.agenda}
              calendarReady={data.agendaReady && data.eventsReady}
              agendaFailed={!!data.failed.agenda || !!data.failed.month}
              items={shopping}
              shoppingReady={data.shoppingReady}
              leftovers={leftovers}
              onMoveLeftovers={moveLeftovers}
              onAddEvent={(event) => handleEventsChange([...events, event])}
              onShoppingChange={handleShoppingChange}
              goals={data.goals}
              goalsReady={data.goalsReady}
              drafts={drafts}
              onGoalsChange={handleGoalsChange}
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
            <ShoppingBook
              items={shopping}
              fromServer={data.shoppingFromServer}
              onChange={handleShoppingChange}
              openThing={searchParams.get('item')}
              onThingClosed={() =>
                setSearchParams({ screen: 'shopping' }, { replace: true })
              }
              kept={jotted}
            />
          )}
        </div>
      </main>
      {undo.slip}
    </div>
  )
}
