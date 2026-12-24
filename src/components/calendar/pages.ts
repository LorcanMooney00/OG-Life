import type { CalendarEvent } from '../../types'
import type { Kept } from '../WritingLine'

/** The three books that hold the plans. */
type PlanBook = 'week' | 'calendar' | 'upcoming'
const planBooks: string[] = ['week', 'calendar', 'upcoming']
export const isPlanBook = (book: string): book is PlanBook =>
  planBooks.includes(book)

/** Turns to a day, in the book that is open or in another one. */
export type OpenBook = (book: PlanBook | 'goals', date: Date) => void

/** What each of the three is given to work with. */
export type PlanPage = {
  /** The day it is open on. */
  date: Date
  today: Date
  events: CalendarEvent[]
  ready: boolean
  loadFailed: boolean
  /** Half-written words, which wait while another page or book is looked at. */
  drafts: Kept
  open: OpenBook
  onChange: (events: CalendarEvent[]) => void
}
