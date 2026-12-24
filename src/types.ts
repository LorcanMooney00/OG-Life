import type { AisleId } from './lib/shopping/aisles'

export type CalendarEvent = {
  id: string
  title: string
  notes: string
  eventDate: string
  eventTime: string | null
  endTime?: string | null
  assignedTo?: string | null
  creator?: string
  recurrence:
    | 'none'
    | 'daily'
    | 'weekly'
    | 'biweekly'
    | 'every4weeks'
    | 'monthly'
    | 'yearly'
  recurrenceEndDate: string | null
  /**
   * Marks this event as an anniversary / birthday. When true the Home
   * dashboard will surface it as a countdown card in the week leading up to
   * each occurrence.
   * Independent of `recurrence` so one-offs (first dates, etc.) work too,
   * but the form defaults to `recurrence: 'yearly'` when the toggle is on.
   */
  isAnniversary: boolean
  /**
   * To be done on any day of the week `eventDate` falls in, rather than on that
   * date. These have no time, and `lib/weekPlans` finds them.
   */
  forWeek?: boolean
  createdAt: string
}

export type ShoppingItem = {
  creator?: string
  id: string
  name: string
  quantity: string | null
  purchased: boolean
  sortOrder: number
  createdAt: string
  /** When it was last crossed out. Null if it never was, as far as is known. */
  boughtAt?: string | null
  /** The aisle someone moved it to. Undefined while the database can't keep it. */
  aisle?: AisleId | null
}
