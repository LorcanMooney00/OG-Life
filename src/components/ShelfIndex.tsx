import { useState } from 'react'
import { addressOf, indexOf, todosIn, todosOn } from '../lib/addresses'
import { mondayOf } from '../lib/calendarGrid'
import { collectOccurrencesInRange } from '../lib/calendarOccurrences'
import { addDays, formatLongDate, parseYmd } from '../lib/date'
import { goalIndex } from '../lib/goalIndex'
import type { Goal } from '../lib/goals'
import { books, overview } from '../lib/notebooks'
import { linesOf, wordsIn } from '../lib/notes/lines'
import { nameOf } from '../lib/notes/names'
import { asked } from '../lib/notes/search'
import { useNotes } from '../lib/notes/useNotes'
import { plain } from '../lib/plain'
import { reminderIndex } from '../lib/reminderIndex'
import type { Reminder } from '../lib/reminders'
import { useSpace } from '../lib/space'
import { WEEKS_KEPT, weekLabel, weekPlans, whichWeek } from '../lib/weekPlans'
import type { CalendarEvent, ShoppingItem } from '../types'
import { useCovers } from './useCovers'

export type ShelfContents = {
  events?: CalendarEvent[]
  items?: ShoppingItem[]
  goals?: Goal[]
  reminders?: Reminder[]
}

/** Finds a page in any book, from the bookshelf. */
export function ShelfIndex({
  events = [],
  items = [],
  goals = [],
  reminders = [],
  find,
  back,
  choose,
}: ShelfContents & {
  /** What was looked for in a book, and is not in there. */
  find: string
  back: () => void
  choose: (url: string) => void
}) {
  const { prefs } = useSpace()
  const { notes } = useNotes()
  const { covers } = useCovers()
  const [query, setQuery] = useState(find)
  const today = new Date()
  const words = asked(query)
  const matches = [
    { heading: 'Whiteboard', title: overview.label, url: overview.url },
    ...books.map((b, i) => ({
      // A renamed book can still be found by what it is.
      heading: covers[i].name === b.label ? 'Book' : 'Book · ' + b.label,
      title: covers[i].name,
      url: b.url,
    })),
    {
      heading: 'On its own shelf',
      title: covers[indexOf('album')].name,
      url: addressOf('album'),
    },
    {
      heading: covers[indexOf('calendar')].name + ' · Upcoming',
      title: 'Agenda',
      url: addressOf('agenda'),
    },
    ...(prefs.markedDay
      ? [
          {
            heading: 'Bookmark',
            title: formatLongDate(parseYmd(prefs.markedDay)),
            url: addressOf('calendar', { date: prefs.markedDay }),
          },
        ]
      : []),
    ...notes.map(({ id, body }) => ({
      heading: 'Note',
      title: nameOf(linesOf(body)),
      url: addressOf('notes', { entry: id }),
      all: wordsIn(body),
    })),
    ...reminderIndex(reminders, today),
    ...items.map((item) => ({
      heading: item.purchased ? 'Buy again' : 'Shopping',
      title: item.name,
      url: addressOf('shopping', { item: item.id }),
    })),
    ...goalIndex(goals, today),
    ...collectOccurrencesInRange(events, today, addDays(today, 90)).map(
      ({ event, date, ymd }) => ({
        heading: formatLongDate(date),
        title: event.title,
        url: addressOf('calendar', { date: ymd }),
      }),
    ),
    // Three months of weeks, then the last few, most recent first.
    ...Array.from({ length: 13 + WEEKS_KEPT }, (_, i) =>
      addDays(mondayOf(today), 7 * (i < 13 ? i : 12 - i)),
    ).flatMap((monday) => {
      const week = whichWeek(monday, today)
      return weekPlans(events, monday).map(({ event }) => ({
        heading:
          week === 'that week' ? 'In ' + weekLabel(monday) : 'Any day ' + week,
        title: event.title,
        url: addressOf(todosIn(monday, today), todosOn(monday)),
      }))
    }),
  ].filter((x) => {
    const text = plain(('all' in x ? x.all : x.title) + ' ' + x.heading)
    return words.every((word) => text.includes(word))
  })
  return (
    <section className="shelf-index">
      <div>
        <h2>Shelf index</h2>
        <button onClick={back}>Back to shelf</button>
      </div>
      <input
        type="search"
        autoFocus
        aria-label="Search the shelf"
        placeholder="Find a page…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {!matches.length && <p>No matching pages</p>}
      {matches.slice(0, 100).map(({ title, heading, url }, i) => (
        <button key={url + i} onClick={() => choose(url)}>
          <small>{heading}</small>
          <span>{title}</span>
        </button>
      ))}
    </section>
  )
}
