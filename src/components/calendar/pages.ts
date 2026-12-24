import type { ReactNode } from 'react'
import type { Reminders } from '../../lib/reminderList'
import type { CalendarEvent } from '../../types'
import type { Kept } from '../WritingLine'

/** Turns to a day: in the month, in the agenda or in another book. */
export type OpenBook = (
  place: 'calendar' | 'agenda' | 'goals',
  date: Date,
) => void
/**
 * Opens what can be done on any day of the week that a day is in, with one of
 * those to-dos in view if it is named.
 */
export type OpenTodos = (date: Date, todo?: string) => void

/** Turns to the other page of the Calendar. */
export type TurnPage = (to: 'calendar' | 'agenda') => void

/** What both pages of the Calendar are given to work with. */
export type PlanPage = {
  /** The names of the two, at the top. */
  tabs: ReactNode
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
