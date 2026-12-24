import { Link } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { useSpace } from '../lib/space'
import { OverviewSetup, EveningPlanner, ActivityFeed } from './SharedHome'
import { Icon, WeekStrip } from './Design'
import { PlanText } from './PlanLine'
import { HomeGoals } from './goals/HomeGoals'
import { OnOverview as NotesOnOverview } from './notes/OnOverview'
import { ReminderSheet } from './reminders/ReminderSheet'
import { OnOverview } from './shopping/OnOverview'
import { ThisWeek } from './ThisWeek'
import { TodayLines } from './TodayLines'
import { Upcoming } from './Upcoming'
import {
  useOverdueFirst,
  useRemindersInDays,
} from '../hooks/useRemindersInDays'
import { useWritten } from '../hooks/useWritten'
import { byDay, countOf } from '../lib/byDay'
import {
  addDays,
  anniversaryCountdownLabel,
  parseYmd,
  toYmd,
} from '../lib/date'
import { mondayOf } from '../lib/calendarGrid'
import { findUpcomingAnniversaries } from '../lib/calendarOccurrences'
import type { Goal } from '../lib/goals'
import type { Reminders } from '../lib/reminderList'
import { dayOf, type Reminder } from '../lib/reminders'
import type { CalendarEvent, ShoppingItem } from '../types'
import type { OpenBook, OpenTodos } from './calendar/pages'
import type { Kept } from './WritingLine'

type Props = {
  today: Date
  /** The goal or the reminder that was written last from the + menu. */
  added?: string
  events: CalendarEvent[]
  reminders: Reminders
  calendarReady: boolean
  agendaFailed: boolean
  items: ShoppingItem[]
  shoppingReady: boolean
  /** To-dos that last week ended without. See `Leftovers`. */
  leftovers: CalendarEvent[]
  onMoveLeftovers: () => void
  onAddEvent: (event: CalendarEvent) => void
  /** The words are for the slip that offers Undo. */
  onShoppingChange: (items: ShoppingItem[], undo?: string) => void
  goals: Goal[]
  goalsReady: boolean
  drafts: Kept
  onGoalsChange: (goals: Goal[]) => void
  openBook: OpenBook
  openTodos: OpenTodos
  openShopping: () => void
}

// One pull of the pen under the date, then a lighter flick back.
function Flourish() {
  return (
    <svg className="date-flourish" viewBox="0 0 300 24" aria-hidden="true">
      <path d="M2.13 9.95Q3.44 9.66 4.23 9.46Q5.02 9.25 6.37 9.01Q7.72 8.78 10.09 8.57Q12.46 8.35 16.21 8.18Q19.96 8 24.92 7.82Q29.87 7.64 35.64 7.48Q41.4 7.32 47.58 7.2Q53.77 7.08 60.06 7.05Q66.36 7.01 73.04 7.08Q79.72 7.14 86.79 7.27Q93.86 7.4 101.24 7.55Q108.61 7.7 116.23 7.81Q123.86 7.93 132 8.03Q140.15 8.12 148.63 8.18Q157.12 8.23 165.56 8.21Q174.01 8.19 182.01 8.09Q190.02 7.98 197.67 7.77Q205.33 7.55 212.81 7.26Q220.29 6.97 227.34 6.65Q234.39 6.33 240.76 6.05Q247.13 5.76 252.72 5.53Q258.31 5.3 263.32 5.07Q268.34 4.84 272.67 4.63Q277.01 4.43 280.56 4.29Q284.11 4.15 286.74 4.12Q289.36 4.09 290.92 4.16Q292.47 4.23 293.22 4.36Q293.97 4.49 294.25 4.64Q294.54 4.8 294.67 4.83Q294.79 4.86 294.76 4.85Q294.72 4.83 294.38 5.18Q294.04 5.53 293.55 5.93Q293.06 6.33 292.73 6.63L292.4 6.92L293.6 8.28Q294.24 7.72 294.76 7.28Q295.28 6.85 295.77 6.3Q296.27 5.75 296.37 4.99Q296.48 4.22 295.99 3.75Q295.51 3.27 294.97 3.02Q294.44 2.77 293.53 2.62Q292.63 2.47 291 2.4Q289.38 2.33 286.73 2.33Q284.07 2.33 280.51 2.43Q276.94 2.53 272.59 2.7Q268.25 2.87 263.24 3.07Q258.23 3.27 252.64 3.46Q247.04 3.65 240.67 3.87Q234.3 4.1 227.25 4.34Q220.2 4.58 212.73 4.79Q205.26 4.99 197.62 5.11Q189.98 5.22 181.99 5.21Q174 5.2 165.57 5.12Q157.14 5.03 148.66 4.94Q140.18 4.85 132.03 4.79Q123.89 4.73 116.27 4.69Q108.66 4.64 101.28 4.54Q93.91 4.43 86.83 4.32Q79.76 4.21 73.06 4.17Q66.36 4.13 60.03 4.22Q53.71 4.31 47.51 4.53Q41.32 4.76 35.54 5.08Q29.77 5.39 24.81 5.73Q19.85 6.07 16.08 6.38Q12.32 6.69 9.91 7.01Q7.51 7.34 6.11 7.68Q4.71 8.02 3.91 8.32Q3.12 8.62 2.5 8.84L1.87 9.05Z" />
      <path d="M292.57 6.77Q291.44 7.35 290.7 7.74Q289.96 8.14 288.53 8.56Q287.11 8.98 284.45 9.36Q281.8 9.74 277.84 10.04Q273.88 10.35 269.02 10.59Q264.17 10.84 258.85 11.07Q253.54 11.3 247.95 11.57Q242.37 11.83 236.16 12.11Q229.96 12.38 223.56 12.64Q217.16 12.91 211.05 13.17Q204.94 13.44 199.12 13.78Q193.31 14.11 187.63 14.52Q181.95 14.92 176.65 15.34Q171.34 15.76 166.64 16.18Q161.93 16.59 157.73 17.03Q153.53 17.47 149.82 17.9Q146.11 18.33 142.95 18.72Q139.79 19.11 137.24 19.45Q134.69 19.79 132.75 20.13Q130.81 20.47 129.39 20.76Q127.97 21.06 126.97 21.26L125.98 21.46L126.02 21.74Q128.04 21.46 129.47 21.27Q130.9 21.08 132.85 20.84Q134.8 20.61 137.35 20.35Q139.9 20.08 143.06 19.79Q146.23 19.5 149.94 19.19Q153.66 18.89 157.86 18.59Q162.07 18.29 166.78 17.98Q171.48 17.68 176.79 17.36Q182.09 17.05 187.77 16.73Q193.45 16.42 199.25 16.09Q205.06 15.76 211.16 15.44Q217.26 15.13 223.66 14.86Q230.05 14.6 236.26 14.35Q242.47 14.1 248.06 13.81Q253.66 13.52 258.97 13.18Q264.28 12.84 269.14 12.5Q274 12.16 277.99 11.83Q281.98 11.51 284.72 11.15Q287.45 10.8 289.03 10.34Q290.61 9.88 291.46 9.45Q292.3 9.01 292.86 8.72L293.43 8.43Z" />
    </svg>
  )
}

export function HomeView({
  today,
  added,
  events,
  reminders,
  calendarReady,
  agendaFailed,
  items,
  shoppingReady,
  leftovers,
  onMoveLeftovers,
  onAddEvent,
  onShoppingChange,
  goals,
  goalsReady,
  drafts,
  onGoalsChange,
  openBook,
  openTodos,
  openShopping,
}: Props) {
  const space = useSpace()
  const [planning, setPlanning] = useState(false)
  const [reminder, openReminder] = useState<Reminder | null>(null)
  const { written, onWritten } = useWritten(added)
  const key = toYmd(today)
  const last = toYmd(addDays(today, 14))
  const first = useOverdueFirst(reminders.all, today)
  const listed = useRemindersInDays(reminders.all, today, first)
  const onOwnDay = useRemindersInDays(reminders.all, today)
  const { days, ownDays, celebrations } = useMemo(() => {
    const [from, to] = [mondayOf(today), addDays(today, 14)]
    return {
      days: byDay(events, listed, from, to),
      ownDays: byDay(events, onOwnDay, from, to),
      celebrations: findUpcomingAnniversaries(events, today, 7),
    }
  }, [today, events, listed, onOwnDay])
  const photo = space.prefs.wallpaper
  const artwork = photo.startsWith('data:image/jpeg;')
    ? photo
    : photo === 'mist'
      ? '/moonrise.webp'
      : '/coast.webp'
  const date = today.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
  })
  const title = today.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
  const openDay = (date: Date) => openBook('calendar', date)
  return (
    <div className="overview">
      <OverviewSetup />
      {planning && (
        <EveningPlanner
          today={today}
          events={events}
          close={() => setPlanning(false)}
          onAddEvent={onAddEvent}
        />
      )}
      {reminder && (
        <ReminderSheet
          reminder={reminder}
          reminders={reminders}
          onMoved={(moved) => {
            onWritten(moved.id)
            if (dayOf(moved) > last) openDay(parseYmd(dayOf(moved)))
          }}
          onClose={() => openReminder(null)}
        />
      )}
      <div
        className="date-entry"
        data-wallpaper={
          photo ? (photo === 'dusk' ? 'dusk' : 'photo') : undefined
        }
      >
        <h1>
          {title
            .split(date)
            .flatMap((words, i) =>
              i ? [<span key={i}>{date}</span>, words] : words,
            )}
          <Flourish />
        </h1>
        {photo && (
          <span
            className="photo-print"
            aria-hidden="true"
            style={{ backgroundImage: 'url(' + artwork + ')' }}
          />
        )}
      </div>
      <WeekStrip
        date={today}
        counts={new Map([...ownDays].map(([ymd, on]) => [ymd, on.length]))}
        words={(ymd) => countOf(ownDays.get(ymd) ?? [])}
        onSelect={openDay}
      />
      <TodayLines
        today={today}
        things={days.get(key) ?? []}
        written={written}
        ready={calendarReady}
        failed={agendaFailed}
        reminders={reminders}
        onOpenReminder={openReminder}
        openBook={openBook}
      />
      {calendarReady && (
        <>
          <ThisWeek
            today={today}
            events={events}
            leftovers={leftovers}
            drafts={drafts}
            onMoveLeftovers={onMoveLeftovers}
            onAddEvent={onAddEvent}
            openTodos={openTodos}
          />
          {goalsReady && (
            <HomeGoals
              goals={goals}
              today={today}
              drafts={drafts}
              onChange={onGoalsChange}
              onWritten={onWritten}
              open={(date) => openBook('goals', date)}
            />
          )}
          <Upcoming
            today={today}
            plans={[...days.values()].flat().filter(({ ymd }) => ymd > key)}
            goals={goals}
            reminders={reminders}
            onOpenReminder={openReminder}
            written={written}
            onGoalsChange={onGoalsChange}
            onFindEvenings={() => setPlanning(true)}
            openBook={openBook}
          />
        </>
      )}
      {celebrations.length > 0 && (
        <section>
          <h2>
            <span className="underlined">Celebrations</span>
          </h2>
          {celebrations.map(({ occurrence, daysUntil, yearsSince }) => (
            <button
              key={occurrence.event.id + occurrence.ymd}
              className="writing-line"
              onClick={() => openDay(occurrence.date)}
            >
              <PlanText
                note={
                  <>
                    {anniversaryCountdownLabel(daysUntil)}
                    {yearsSince > 0
                      ? ' · ' +
                        yearsSince +
                        (yearsSince === 1 ? ' year' : ' years')
                      : ''}
                  </>
                }
              >
                {occurrence.event.title}
              </PlanText>
            </button>
          ))}
        </section>
      )}
      {space.prefs.showShopping && (
        <OnOverview
          items={items}
          ready={shoppingReady}
          onChange={onShoppingChange}
          open={openShopping}
        />
      )}
      <NotesOnOverview />
      {space.prefs.showActivity && <ActivityFeed today={today} />}
      <Link
        className="chapter"
        to={
          '/app/settings' +
          (!space.partners.length
            ? '#partner'
            : space.prefs.books || space.prefs.hand || space.prefs.paper
              ? ''
              : '#notebooks')
        }
      >
        Settings
        <small>
          {!space.partners.length
            ? 'Invite a partner'
            : space.prefs.books || space.prefs.hand || space.prefs.paper
              ? 'Manage your space'
              : 'Make it yours'}
        </small>
        <Icon name="next" size={16} />
      </Link>
    </div>
  )
}
