import { useState, useEffect } from 'react'
import { useSpace } from '../lib/space'
import { addDays, toYmd } from '../lib/date'
import { mondayOf } from '../lib/calendarGrid'
import { weekName } from '../lib/weekPlans'
import {
  goalsOn,
  leftOver,
  readBook,
  repeats,
  weekRepeats,
  writeBook,
  type Goals,
  type Unit,
} from '../lib/personalBook'
import { useDominantHorizontalSwipe } from '../hooks/useDominantHorizontalSwipe'
import { Icon, WeekStrip } from './Design'
import { GoalList } from './GoalList'
import { TurningPage } from './TurningPage'
import './PersonalBook.css'

export function PersonalBook({
  date,
  today,
  select,
}: {
  date: Date
  today: Date
  select: (d: Date) => void
}) {
  const { me } = useSpace()
  const storageKey = 'og:personal:' + me.id
  const [book, setBook] = useState(() => readBook(storageKey))
  const day = toYmd(date)
  const shift = (n: number) => select(addDays(date, n))
  const swipe = useDominantHorizontalSwipe({
    onSwipeLeft: () => shift(1),
    onSwipeRight: () => shift(-1),
  })
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === storageKey || e.key === null) setBook(readBook(storageKey))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [storageKey])
  if (!book)
    return (
      <p role="alert">
        Personal pages couldn’t be read. Check your browser storage and reopen
        this book.
      </p>
    )
  const save = (unit: Unit, list: Goals) => {
    const next = { ...book, [unit]: list }
    if (!writeBook(storageKey, next)) return false
    setBook(next)
    return true
  }
  const counts = new Map<string, number>()
  for (let i = 0; i < 7; i++) {
    const d = addDays(mondayOf(date), i)
    counts.set(toYmd(d), goalsOn(book.day, d).length)
  }
  const current = day === toYmd(today)
  const weekday = date.toLocaleDateString(undefined, { weekday: 'long' })
  const title = current
    ? 'Today'
    : day === toYmd(addDays(today, 1))
      ? 'Tomorrow'
      : day === toYmd(addDays(today, -1))
        ? 'Yesterday'
        : weekday
  const week = weekName(date, today)
  const thisWeek = week === 'this week'
  return (
    <div className="personal-book">
      <TurningPage page={Date.parse(day) / 86400000}>
        <div
          className="personal-page"
          {...swipe}
          onTouchStart={(e) => {
            if (
              !(e.target as Element).closest('.goal-grip,input,.goal-options')
            )
              swipe.onTouchStart(e)
          }}
        >
          <div className="personal-heading">
            <div>
              <h1>{title}</h1>
              <p>
                {date.toLocaleDateString(undefined, {
                  weekday: current ? 'long' : undefined,
                  day: 'numeric',
                  month: 'long',
                  year:
                    date.getFullYear() !== today.getFullYear()
                      ? 'numeric'
                      : undefined,
                })}
              </p>
            </div>
            <div>
              <button aria-label="Previous day" onClick={() => shift(-1)}>
                <Icon name="prev" />
              </button>
              {!current && <button onClick={() => select(today)}>Today</button>}
              <button aria-label="Next day" onClick={() => shift(1)}>
                <Icon name="next" />
              </button>
            </div>
          </div>
          <WeekStrip
            unit="goal"
            date={date}
            counts={counts}
            onSelect={select}
          />
          <GoalList
            unit="day"
            heading="For the day"
            date={date}
            list={book.day}
            choices={repeats}
            prompt={'Add something for ' + (current ? 'today' : weekday)}
            save={(list) => save('day', list)}
            select={select}
          />
          <GoalList
            unit="week"
            heading={'For ' + (thisWeek ? 'the week' : week)}
            date={mondayOf(date)}
            list={book.week}
            left={thisWeek ? leftOver(book.week, today) : []}
            choices={weekRepeats}
            prompt={'Add something for ' + week}
            save={(list) => save('week', list)}
            select={select}
          />
          <p className="personal-local">
            <Icon name="lock" size={15} />
            Only on this device · Not shared
          </p>
        </div>
      </TurningPage>
    </div>
  )
}
