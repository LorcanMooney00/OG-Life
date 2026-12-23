import type { CalendarEvent } from '../types'
import { createId } from './id'

/** A plan for one whole day, unless `changes` says otherwise. */
export function newEvent(
  changes: Partial<CalendarEvent> & Pick<CalendarEvent, 'eventDate'>,
): CalendarEvent {
  return {
    id: createId(),
    title: '',
    notes: '',
    eventTime: null,
    recurrence: 'none',
    recurrenceEndDate: null,
    isAnniversary: false,
    createdAt: new Date().toISOString(),
    ...changes,
  }
}
