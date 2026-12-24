import { useEffect } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import type { OpenBook, OpenTodos } from '../components/calendar/pages'
import {
  addressOf,
  asksForTodos,
  bookAt,
  todosIn,
  todosOn,
} from '../lib/addresses'
import { parseYmd, toYmd } from '../lib/date'
import { isAhead } from '../lib/upcoming'
import { weekOf } from '../lib/weekPlans'
import type { CalendarEvent } from '../types'

type Page = { screen: string; date?: string; view?: string }

/**
 * Which book is open and on what page, as the address has it, and the ways to
 * other pages.
 */
export function usePages(now: Date) {
  const [asked, setAsked] = useSearchParams()
  const screen = bookAt(asked)
  const day = asked.get('date')
  const date =
    day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? parseYmd(day) : new Date()
  const forTodos = asksForTodos(asked)

  // The to-dos are asked for once. Loading the page again or going back to it
  // does not ask again, and the next alert for the same week does. The router
  // need not know, because nothing on the page changes.
  const { key } = useLocation()
  const plain = addressOf(
    screen,
    screen === 'calendar' ? { date: toYmd(date) } : {},
  )
  useEffect(() => {
    // Somebody may have gone on to another page in the meantime.
    const here = (history.state?.key ?? 'default') === key
    if (forTodos && here) history.replaceState(history.state, '', plain)
  }, [key, forTodos, plain])

  const turnTo = (page: Page, todo?: string) =>
    setAsked(page, {
      // Back goes to the book before this one, not through all of its pages.
      replace: page.screen === screen,
      state: todo && { todo },
    })
  const openBook: OpenBook = (book, date) => {
    const ymd = toYmd(date)
    // These two open on today, and still do if they are loaded again tomorrow.
    const start =
      (book === 'upcoming' || book === 'goals') && ymd === toYmd(now)
    turnTo(start ? { screen: book } : { screen: book, date: ymd })
  }
  const openTodos: OpenTodos = (date, todo) =>
    turnTo({ screen: todosIn(date, now), ...todosOn(date) }, todo)

  return {
    screen,
    date,
    forTodos,
    openBook,
    openTodos,
    /** Turns to what is new. Upcoming may not go that far, but Calendar does. */
    showAdded({
      id,
      forWeek,
      eventDate,
    }: Pick<CalendarEvent, 'id' | 'forWeek' | 'eventDate'>) {
      const day = parseYmd(eventDate)
      const ahead = screen === 'upcoming' && isAhead(eventDate, toYmd(now))
      if (!forWeek) openBook(ahead ? 'upcoming' : 'calendar', day)
      else if (screen === 'upcoming') openTodos(day, id)
      else {
        const sameWeek = weekOf(toYmd(date)) === eventDate
        turnTo({ screen, ...todosOn(sameWeek ? date : day) }, id)
      }
    },
  }
}
