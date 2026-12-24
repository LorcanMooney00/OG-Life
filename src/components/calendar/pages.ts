import type { Reminders } from '../../lib/reminderList'
import type { CalendarEvent } from '../../types'
import type { Kept } from '../WritingLine'

/** The two books that hold the plans, and the reminders among them. */
type PlanBook = 'calendar' | 'upcoming'
export const isPlanBook = (book: string): book is PlanBook =>
  book === 'calendar' || book === 'upcoming'

/** Turns to a day, in the book that is open or in another one. */
export type OpenBook = (book: PlanBook | 'goals', date: Date) => void
/**
 * Opens what can be done on any day of the week that a day is in, with one of
 * those to-dos in view if it is named.
 */
export type OpenTodos = (date: Date, todo?: string) => void

/** What both of them are given to work with. */
export type PlanPage = {
  /** The day it is open on. */
  date: Date
  /** It was opened for the to-dos of that week. */
  forTodos: boolean
  today: Date
  events: CalendarEvent[]
  reminders: Reminders
  ready: boolean
  loadFailed: boolean
  /** Half-written words, which wait while another page or book is looked at. */
  drafts: Kept
  open: OpenBook
  openTodos: OpenTodos
  onChange: (events: CalendarEvent[]) => void
}
