import { useEffect } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type {
  OpenBook,
  OpenTodos,
  TurnPage,
} from '../components/calendar/pages'
import {
  addressOf,
  asksForTodos,
  bookAt,
  placeAt,
  todosIn,
  todosOn,
  type Place,
} from '../lib/addresses'
import { isAhead } from '../lib/agenda'
import { parseYmd, toYmd } from '../lib/date'
import { weekOf } from '../lib/weekPlans'
import type { CalendarEvent } from '../types'

/** What goes along with an address. */
type Along = {
  /** The to-do to bring into view. See `useIntoView`. */
  todo?: string
  /** The day that the month was left on, unless it was today. */
  left?: string
  /** The page that Back goes to, where one of these opened the other. */
  under?: Place
}

/**
 * Which book is open and on what page, as the address has it, and the ways to
 * other pages.
 */
export function usePages(now: Date) {
  const [asked] = useSearchParams()
  const navigate = useNavigate()
  const place = placeAt(asked)
  const day = asked.get('date')
  const date = day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? parseYmd(day) : now
  const forTodos = asksForTodos(asked)

  // The to-dos are asked for once. Loading the page again or going back to it
  // does not ask again, and the next alert for the same week does. The router
  // need not know, because nothing on the page changes.
  const { key, state } = useLocation()
  const plain = addressOf(
    place,
    place === 'calendar' ? { date: toYmd(date) } : {},
  )
  useEffect(() => {
    // Somebody may have gone on to another page in the meantime.
    const here = (history.state?.key ?? 'default') === key
    if (forTodos && here) history.replaceState(history.state, '', plain)
  }, [key, forTodos, plain])

  const along: Along = state ?? {}
  const chosen = toYmd(date) === toYmd(now) ? undefined : toYmd(date)
  const left = place === 'calendar' ? chosen : along.left
  const turnTo = (to: Place, page: Record<string, string>, todo?: string) => {
    // Back goes to the page before this one, not through all of its days.
    const replace = to === place
    const under = replace ? along.under : place
    void navigate(addressOf(to, page), {
      replace,
      state: { todo, left, under },
    })
  }
  /** By its name at the top of the Calendar, which is no step to go back over. */
  const turnPage: TurnPage = (to) => {
    if (to === along.under) return void navigate(-1)
    // The month waits on the day it was left on, while the agenda starts today.
    const day = to === 'calendar' && to !== place && left
    void navigate(addressOf(to, day ? { date: day } : {}), {
      replace: true,
      state: { left },
    })
  }
  const openBook: OpenBook = (book, date) => {
    const ymd = toYmd(date)
    // The others open on today, and still do if they are loaded again tomorrow.
    const start = book !== 'calendar' && ymd === toYmd(now)
    turnTo(book, start ? {} : { date: ymd })
  }
  const openTodos: OpenTodos = (date, todo) =>
    turnTo(todosIn(date, now), todosOn(date), todo)

  return {
    screen: bookAt(asked),
    place,
    date,
    forTodos,
    openBook,
    openTodos,
    turnPage,
    /** Turns to what is new. The agenda may not go that far, but the month does. */
    showAdded({
      id,
      forWeek,
      eventDate,
    }: Pick<CalendarEvent, 'id' | 'forWeek' | 'eventDate'>) {
      const day = parseYmd(eventDate)
      const ahead = place === 'agenda' && isAhead(eventDate, toYmd(now))
      if (!forWeek) openBook(ahead ? 'agenda' : 'calendar', day)
      else if (place === 'agenda') openTodos(day, id)
      else {
        const sameWeek = weekOf(toYmd(date)) === eventDate
        turnTo('calendar', todosOn(sameWeek ? date : day), id)
      }
    },
  }
}
