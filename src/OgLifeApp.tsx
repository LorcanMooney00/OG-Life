import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { AlbumBook } from './components/album/AlbumBook'
import { useKeepPictures } from './components/album/useKeepPictures'
import { AppHeader, type HeaderHandle } from './components/AppHeader'
import { CalendarBook } from './components/calendar/CalendarBook'
import type { PlanPage } from './components/calendar/pages'
import { useIntoView } from './components/calendar/useIntoView'
import { GoalsBook } from './components/goals/GoalsBook'
import { HomeView } from './components/HomeView'
import { LeftOut } from './components/LeftOut'
import { fetchWritingSoon } from './components/notes/editor/fetchWriting'
import { NotesBook } from './components/notes/NotesBook'
import { PullToRefreshIndicator } from './components/PullToRefreshIndicator'
import { QuickAdd, type Action } from './components/QuickAdd'
import { RemindersMoved } from './components/reminders/RemindersMoved'
import { ShoppingBook } from './components/shopping/ShoppingBook'
import { ShoppingSkeleton } from './components/shopping/ShoppingSkeleton'
import { SyncNotice } from './components/SyncNotice'
import { useUndoSlip } from './components/useUndoSlip'
import type { Drafts } from './components/WritingLine'
import { useInstallPrompt } from './contexts/InstallPromptContext'
import { useArrival } from './hooks/useArrival'
import { useKeepFresh } from './hooks/useKeepFresh'
import { useKeptState } from './hooks/useKeptState'
import { useShoppingMotion } from './hooks/useMotion'
import { useNow } from './hooks/useNow'
import { usePages } from './hooks/usePages'
import { usePlannerData } from './hooks/usePlannerData'
import { usePullToRefresh } from './hooks/usePullToRefresh'
import { addressOf } from './lib/addresses'
import { onOverview } from './lib/comingSoon'
import { addDays, parseYmd, toYmd } from './lib/date'
import { dayToShow, type Goal } from './lib/goals'
import type { PlannerChange } from './lib/outbox'
import { addReminder, type Reminders } from './lib/reminderList'
import { dayOf } from './lib/reminders'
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
  /** The goal or the reminder that was written last from the + menu. */
  const [added, setAdded] = useState<string>()
  const now = useNow()
  const {
    screen,
    place,
    date: pageDate,
    forTodos,
    openBook,
    openTodos,
    turnPage,
    showAdded,
  } = usePages(now)
  const isAgenda = place === 'agenda'
  // The agenda is one list from today on, wherever in it the page is open.
  const calendarDate = screen === 'goals' || isAgenda ? new Date() : pageDate
  const year = calendarDate.getFullYear()
  const month = calendarDate.getMonth()
  const data = usePlannerData(space.me.id, year, month)
  const { shopping, events, sync } = data
  useKeepPictures(data.goals, data.goalsFromServer)
  const refreshAll = async () => {
    await Promise.all([space.refresh(true), data.refresh()])
  }

  // More often while a list is being shared in a shop.
  useKeepFresh(
    () => void data.refresh(),
    screen === 'shopping' ? 20_000 : 90_000,
  )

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

  useEffect(fetchWritingSoon, [])

  const { root: mainRef, capture } = useShoppingMotion(shopping)
  const { commit } = data
  const undo = useUndoSlip({ page: mainRef, commit, capture })

  const handleEventsChange = (next: CalendarEvent[]) => {
    const removed = events.find((e) => !next.some((row) => row.id === e.id))
    const change = data.changeEvents(next)
    if (removed)
      undo.offerDeleted(
        removed.title,
        change,
        [...space.ticks].filter((id) => id.startsWith(removed.id)),
      )
    else undo.clear()
  }

  // What last week ended without, offered on the Overview.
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

  const reminders: Reminders = {
    all: data.reminders,
    onChange(next, deleted) {
      const change = data.changeReminders(next)
      // Ticking the next one doesn't take back the offer of Undo.
      if (deleted) undo.offerDeleted(deleted, change)
    },
  }
  // Each of them was a page of Notes once, and had an address there.
  const asked = screen === 'notes' && searchParams.get('entry')
  const askedReminder = data.reminders.find(({ id }) => id === asked)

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
  const albumMonth = searchParams.get('month')
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [place, opened, albumMonth, mainRef])
  const bring = useIntoView(mainRef)

  const header = useRef<HeaderHandle>(null)
  const [savedNote, setSavedNote] = useState<string>()

  // Half-written words stay while other books or other apps are looked at.
  const drafts = useKeptState<Drafts>(space.me.id, 'drafts', {})
  const jotted = useKeptState(space.me.id, 'jotted', '')
  const page: Omit<PlanPage, 'tabs'> = {
    date: pageDate,
    forTodos,
    today: now,
    events,
    reminders,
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
        date={isAgenda ? now : pageDate}
        events={data.agenda}
        items={shopping}
        goals={data.goals}
        reminders={data.reminders}
        onAdd={screen === 'album' ? undefined : () => setAction('menu')}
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
          date={isAgenda ? now : pageDate}
          calendarReady={data.eventsReady}
          shoppingReady={data.shoppingReady}
          goalsReady={data.goalsReady}
          items={shopping}
          shoppingChange={handleShoppingChange}
          jotted={jotted}
          addEvent={(event) => {
            handleEventsChange([...events, event])
            if (screen === 'calendar') showAdded(event)
            else if (screen === 'home' && event.forWeek)
              bring(`[data-plan='${event.id}']`)
          }}
          addReminder={(reminder) => {
            addReminder(reminders, reminder)
            const eventDate = dayOf(reminder)
            if (screen === 'calendar') showAdded({ id: reminder.id, eventDate })
            else {
              setAdded(reminder.id)
              bring(`[data-plan='${reminder.id}']`)
              if (screen !== 'home' || eventDate > toYmd(addDays(now, 14)))
                openBook('calendar', parseYmd(eventDate))
            }
          }}
          addGoals={(added) => {
            const [goal] = added
            handleGoalsChange([...data.goals, ...added])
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
            // The board hangs on its wall, so there only the sign comes down.
            transform:
              (pullY || refreshing) && screen !== 'home'
                ? `translateY(${refreshing ? 36 : pullY}px)`
                : undefined,
          }}
        >
          <SyncNotice
            sync={sync}
            failed={data.failed}
            hasSaved={data.hasSaved}
            spaceError={space.error}
            retry={() => {
              data.retry()
              void space.refresh()
            }}
            dismiss={data.dismissRejected}
          />
          <LeftOut />
          {screen === 'notes' && !asked && (
            <RemindersMoved
              reminders={data.reminders}
              ready={data.remindersReady}
            />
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
          {screen === 'album' ? (
            <AlbumBook
              goals={data.goals}
              ready={data.goalsReady}
              month={albumMonth}
              today={now}
              turnTo={(month) =>
                setSearchParams({ screen, month }, { replace: true })
              }
            />
          ) : screen === 'goals' ? (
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
          ) : askedReminder ? (
            <Navigate
              replace
              to={addressOf('calendar', { date: dayOf(askedReminder) })}
            />
          ) : screen === 'notes' ? (
            <NotesBook
              failed={!!data.failed.notes}
              onSaved={setSavedNote}
              offerPutBack={undo.offerPutBack}
              lookEverywhere={(words) => header.current!.lookFor(words)}
            />
          ) : screen === 'home' ? (
            <HomeView
              added={added}
              today={now}
              events={data.agenda}
              reminders={reminders}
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
            <CalendarBook
              isAgenda={isAgenda}
              arrival={arrival}
              turnPage={turnPage}
              {...page}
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
