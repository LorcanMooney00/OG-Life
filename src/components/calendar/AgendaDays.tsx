import {
  memo,
  startTransition,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import { inMonth } from '../../lib/calendarGrid'
import { dateFormat, parseYmd, toYmd } from '../../lib/date'
import { everyDay } from '../../lib/everyWeek'
import { byMonth, monthOf, type Day } from '../../lib/agenda'
import { Icon } from '../Design'
import { DayGroup } from './DayGroup'
import type { RowActions } from './DayRow'
import { useDayInList } from './useDayInList'
import { WeekGroup } from './WeekGroup'

const monthName = dateFormat({ month: 'long' })
const monthAndYear = dateFormat({
  month: 'long',
  year: 'numeric',
})
const dayAndMonth = dateFormat({
  day: 'numeric',
  month: 'long',
})
const firstOf = (month: string) => parseYmd(month + '-01')

/** What can be done with a day in a list, and with what is on it. */
export type DayActions = RowActions & {
  onOpen: (date: Date) => void
  onOpenWeek: (monday: Date) => void
}

const Month = memo(function Month({
  name,
  days,
  today,
  onOpen,
  onOpenWeek,
  ...actions
}: DayActions & { name: string | false; days: Day[]; today: Date }) {
  return (
    <section>
      {name && <h2>{name}</h2>}
      {days.map(({ ymd, plans, anyDay }) =>
        anyDay ? (
          <WeekGroup
            key={'week ' + ymd}
            monday={parseYmd(ymd)}
            today={today}
            plans={plans}
            onOpenWeek={onOpenWeek}
            {...actions}
          />
        ) : (
          <DayGroup
            key={ymd}
            date={parseYmd(ymd)}
            today={today}
            plans={plans}
            often={everyDay}
            onOpen={onOpen}
            {...actions}
          />
        ),
      )}
    </section>
  )
})

/**
 * What the list goes on with. It is written out by itself, a screen before
 * anybody gets there, so it seldom has to be pressed.
 */
function NextMonth({ month, onShow }: { month: string; onShow: () => void }) {
  const line = useRef<HTMLButtonElement>(null)
  const show = useEffectEvent(() => startTransition(onShow))
  useEffect(() => {
    const near = new IntersectionObserver(
      (seen) => {
        if (seen.some(({ isIntersecting }) => isIntersecting)) show()
      },
      {
        root: line.current!.closest('.app-scroll'),
        rootMargin: '0px 0px 100%',
      },
    )
    near.observe(line.current!)
    return () => near.disconnect()
  }, [month])
  return (
    <button ref={line} className="cal-next-month" onClick={onShow}>
      Show {monthName(firstOf(month))}
    </button>
  )
}

/** The days with something on them, under the names of their months. */
export function AgendaDays({
  days,
  asked,
  today,
  end,
  ...actions
}: DayActions & {
  days: Day[]
  /** The day that the page is opened on, if any. The list reaches that far. */
  asked: string
  today: Date
  /** The last day of what is loaded. */
  end: string
}) {
  const now = toYmd(today)
  const months = useMemo(() => byMonth(days), [days])
  const [shown, setShown] = useState('')
  const nextMonth = inMonth(today, today.getFullYear(), today.getMonth() + 1)
  const until = [shown, monthOf(asked), monthOf(toYmd(nextMonth))]
    .sort()
    .at(-1)!
  const next = months.find(({ month }) => month > until)?.month
  const list = useDayInList(asked, now)
  return (
    <div ref={list} className="cal-ahead">
      {months
        .filter(({ month }) => month <= until)
        .map(({ month, days }) => (
          <Month
            key={month}
            // This month starts with today.
            name={month !== monthOf(now) && monthAndYear(firstOf(month))}
            days={days}
            today={today}
            {...actions}
          />
        ))}
      {next ? (
        <NextMonth month={next} onShow={() => setShown(next)} />
      ) : (
        <div className="cal-end">
          <p>
            {days.length ? 'That is everything' : 'Nothing planned'} until{' '}
            {dayAndMonth(parseYmd(end))}.
          </p>
          <button onClick={() => actions.onOpen(parseYmd(end))}>
            See later months <Icon name="next" size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
