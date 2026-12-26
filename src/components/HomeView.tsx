import { Link } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { useSpace } from '../lib/space'
import { Board } from './board/Board'
import { WallHead } from './board/WallHead'
import { Celebrations } from './Celebrations'
import { OverviewSetup, EveningPlanner, ActivityFeed } from './SharedHome'
import { Icon, WeekStrip } from './Design'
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
import { addDays, parseYmd, toYmd } from '../lib/date'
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

// The date is underlined twice, the second time with less ink left in the pen.
function Flourish() {
  return (
    <svg className="date-flourish" viewBox="0 0 296 24" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M2.8 6.6Q3.9 6 11.1 5.9Q18.3 5.7 25.5 5.7Q32.7 5.6 39.9 5.5Q47.1 5.4 54.3 5.2Q61.5 5 68.7 4.8Q75.9 4.6 83.1 4.4Q90.3 4.2 97.5 4Q104.7 3.9 112 3.7Q119.2 3.6 126.4 3.6Q133.6 3.6 140.8 3.5Q148 3.5 155.2 3.4Q162.4 3.4 169.6 3.4Q176.8 3.3 184 3.3Q191.2 3.3 198.4 3.3Q205.6 3.2 212.8 3.1Q220 3.1 227.2 3.1Q234.4 3.1 241.6 3.1Q248.8 3.1 256 3.1Q263.2 3.1 270.4 3.2Q277.6 3.2 284.8 3.3Q292 3.3 292.8 3.7Q293.6 4.1 293.9 4.7Q294.1 5.3 293.9 5.9Q293.6 6.5 292.8 7.1Q292 7.6 284.8 7.7Q277.6 7.7 270.4 7.7Q263.2 7.8 256 7.8Q248.8 7.8 241.6 7.8Q234.4 7.8 227.2 7.8Q220 7.9 212.8 8Q205.6 8 198.4 8.1Q191.2 8.2 184 8.2Q176.8 8.2 169.6 8.3Q162.4 8.3 155.2 8.4Q148 8.5 140.8 8.6Q133.6 8.8 126.4 8.9Q119.2 9 112 9.1Q104.8 9.2 97.6 9.3Q90.5 9.4 83.3 9.6Q76.1 9.8 68.9 10Q61.7 10.2 54.5 10.5Q47.3 10.8 40.1 11Q32.9 11.1 25.7 11.2Q18.5 11.4 11.3 11.5Q4.1 11.7 3 11.1Q1.9 10.5 1.5 9.7Q1.1 8.8 1.4 8Q1.8 7.1 2.8 6.6ZM249.7 4.5Q246.9 4.4 249.7 4.3Q252.6 4.2 255.5 4.2Q258.4 4.2 261.2 4.2Q264.1 4.2 267 4.3Q269.9 4.4 267 4.5Q264.1 4.5 261.2 4.6Q258.4 4.6 255.5 4.6Q252.6 4.5 249.7 4.5ZM201.4 7Q198.6 7 201.4 6.8Q204.1 6.7 206.9 6.7Q209.6 6.6 212.4 6.7Q215.1 6.7 217.9 6.8Q220.6 6.8 217.9 6.9Q215.1 7.1 212.4 7.1Q209.6 7.2 206.9 7.1Q204.1 7.1 201.4 7ZM238.8 4.2Q234.1 4.1 238.8 4.1Q243.4 4 248 3.9Q252.7 3.9 257.3 3.9Q262 4 266.6 4.1Q271.3 4.1 266.6 4.2Q262 4.3 257.3 4.3Q252.7 4.3 248 4.3Q243.4 4.3 238.8 4.2ZM217.6 5.4Q214.2 5.3 217.6 5.2Q221.1 5.1 224.5 5.1Q228 5 231.4 5.1Q234.9 5.1 238.3 5.1Q241.8 5.2 238.3 5.3Q234.9 5.3 231.4 5.4Q228 5.4 224.5 5.4Q221.1 5.4 217.6 5.4ZM257.3 5.1Q255.3 5 257.3 4.9Q259.3 4.8 261.3 4.8Q263.2 4.8 265.2 4.8Q267.2 4.8 269.2 4.9Q271.2 5 269.2 5.1Q267.2 5.1 265.2 5.2Q263.2 5.2 261.3 5.2Q259.3 5.2 257.3 5.1ZM231.3 5.6Q226.5 5.5 231.2 5.4Q236 5.3 240.8 5.3Q245.6 5.3 250.4 5.3Q255.2 5.3 260 5.4Q264.8 5.4 260 5.5Q255.2 5.6 250.4 5.6Q245.6 5.6 240.8 5.6Q236 5.6 231.3 5.6ZM198.6 5.3Q195.9 5.3 198.6 5.2Q201.3 5.1 204 5Q206.8 5 209.5 5Q212.2 5 214.9 5.1Q217.6 5.1 214.9 5.2Q212.2 5.3 209.5 5.4Q206.8 5.4 204.1 5.4Q201.3 5.4 198.6 5.3ZM190.8 6.1Q187.3 6 190.8 6Q194.3 5.9 197.8 5.8Q201.4 5.8 204.9 5.8Q208.4 5.8 211.9 5.8Q215.5 5.9 211.9 6Q208.4 6.1 204.9 6.1Q201.4 6.2 197.8 6.2Q194.3 6.2 190.8 6.1Z"
      />
      <path
        fillRule="evenodd"
        d="M25 17.2Q25.9 16.7 31.8 16.6Q37.7 16.5 43.6 16.3Q49.4 16.2 55.3 16Q61.2 15.9 67.1 15.7Q73 15.6 78.8 15.5Q84.7 15.5 90.6 15.5Q96.5 15.5 102.3 15.4Q108.2 15.4 114.1 15.3Q120 15.2 125.9 15.1Q131.7 15 137.6 15Q143.5 14.9 149.4 15Q155.2 15 161.1 15Q167 15 172.9 15Q178.7 15 184.6 15Q190.5 15.1 196.4 15.1Q202.3 15.1 208.1 15.1Q214 15.1 214.6 15.4Q215.2 15.7 215.4 16.2Q215.6 16.6 215.4 17.1Q215.2 17.5 214.6 17.8Q214 18.1 208.1 18.1Q202.2 18.2 196.4 18.2Q190.5 18.2 184.6 18.3Q178.8 18.4 172.9 18.5Q167 18.6 161.1 18.6Q155.3 18.6 149.4 18.6Q143.5 18.6 137.6 18.7Q131.8 18.7 125.9 18.9Q120 19 114.2 19.1Q108.3 19.3 102.4 19.4Q96.5 19.6 90.7 19.7Q84.8 19.7 78.9 19.8Q73 19.9 67.2 20.1Q61.3 20.3 55.4 20.6Q49.6 20.8 43.7 21Q37.8 21.1 31.9 21.2Q26.1 21.3 25.1 21.1Q24.1 20.8 23.7 20Q23.3 19.3 23.7 18.5Q24 17.7 25 17.2ZM158.7 17.8Q156.9 17.7 158.7 17.5Q160.5 17.4 162.3 17.4Q164.1 17.3 165.9 17.3Q167.7 17.4 169.5 17.5Q171.3 17.6 169.5 17.7Q167.7 17.8 165.9 17.9Q164.1 17.9 162.3 17.9Q160.5 17.9 158.7 17.8ZM187.8 17.6Q184.9 17.5 187.8 17.4Q190.8 17.2 193.7 17.2Q196.6 17.1 199.6 17.1Q202.5 17.2 205.4 17.3Q208.4 17.4 205.4 17.5Q202.5 17.6 199.6 17.7Q196.6 17.7 193.7 17.7Q190.8 17.7 187.8 17.6ZM128.5 16.4Q127.1 16.4 128.5 16.3Q130 16.2 131.4 16.2Q132.8 16.1 134.3 16.2Q135.7 16.2 137.2 16.2Q138.6 16.3 137.2 16.3Q135.7 16.4 134.3 16.5Q132.8 16.5 131.4 16.5Q130 16.5 128.5 16.4ZM104.5 16.8Q101.3 16.8 104.5 16.6Q107.6 16.5 110.8 16.4Q113.9 16.3 117.1 16.3Q120.2 16.3 123.4 16.3Q126.5 16.4 123.4 16.5Q120.2 16.7 117.1 16.8Q113.9 16.9 110.8 16.9Q107.6 16.9 104.5 16.8ZM150.5 16.3Q147.2 16.2 150.5 16.1Q153.9 16 157.2 15.9Q160.6 15.8 163.9 15.9Q167.3 15.9 170.6 16Q174 16.1 170.6 16.3Q167.3 16.4 163.9 16.4Q160.6 16.5 157.2 16.4Q153.9 16.4 150.5 16.3ZM125.8 18.1Q123.3 18 125.8 17.9Q128.2 17.8 130.7 17.8Q133.2 17.7 135.6 17.7Q138.1 17.7 140.6 17.7Q143 17.8 140.6 17.9Q138.1 17.9 135.6 18Q133.2 18.1 130.7 18.1Q128.2 18.1 125.8 18.1ZM148.6 17.8Q147.2 17.8 148.6 17.6Q150 17.5 151.5 17.5Q152.9 17.4 154.3 17.4Q155.7 17.5 157.1 17.6Q158.5 17.6 157.1 17.7Q155.7 17.9 154.3 17.9Q152.9 18 151.5 17.9Q150 17.9 148.6 17.8ZM189.3 17.5Q187.9 17.4 189.3 17.4Q190.8 17.3 192.3 17.3Q193.8 17.2 195.2 17.2Q196.7 17.3 198.2 17.3Q199.6 17.4 198.2 17.5Q196.7 17.5 195.2 17.6Q193.8 17.6 192.3 17.6Q190.8 17.6 189.3 17.5Z"
      />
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
  const things = days.get(key) ?? []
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
  const { books, hand, paper } = space.prefs
  // Settings is in the corner, so it is only here with something to offer.
  const offer = !space.partners.length
    ? { at: '#partner', words: 'Invite a partner' }
    : !(books || hand || paper) && { at: '#notebooks', words: 'Make it yours' }
  return (
    <>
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
      <Board
        head={<WallHead today={today} />}
        soon={
          <>
            {calendarReady && (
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
            )}
            <Celebrations on={celebrations} openDay={openDay} />
          </>
        }
        today={
          <>
            <section
              data-pen="blue"
              data-sign={things.length ? 'Today · ' + things.length : 'Today'}
              aria-label="Week"
            >
              <WeekStrip
                date={today}
                counts={
                  new Map([...ownDays].map(([ymd, on]) => [ymd, on.length]))
                }
                words={(ymd) => countOf(ownDays.get(ymd) ?? [])}
                onSelect={openDay}
              />
            </section>
            <TodayLines
              today={today}
              things={things}
              written={written}
              ready={calendarReady}
              failed={agendaFailed}
              reminders={reminders}
              onOpenReminder={openReminder}
              openBook={openBook}
            />
            {calendarReady && (
              <ThisWeek
                today={today}
                events={events}
                leftovers={leftovers}
                drafts={drafts}
                onMoveLeftovers={onMoveLeftovers}
                onAddEvent={onAddEvent}
                openTodos={openTodos}
              />
            )}
          </>
        }
        goals={
          <>
            <OverviewSetup />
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
            {offer && (
              <Link className="chapter" to={'/app/settings' + offer.at}>
                Settings
                <small>{offer.words}</small>
                <Icon name="next" size={16} />
              </Link>
            )}
          </>
        }
        shopping={
          space.prefs.showShopping && (
            <OnOverview
              items={items}
              ready={shoppingReady}
              onChange={onShoppingChange}
              open={openShopping}
            />
          )
        }
        notes={
          <>
            <NotesOnOverview />
            {space.prefs.showActivity && <ActivityFeed today={today} />}
          </>
        }
      />
    </>
  )
}
