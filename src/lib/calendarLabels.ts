import type { CalendarEvent } from '../types'

export const repeats: Record<CalendarEvent['recurrence'], string> = {
  none: 'Never',
  daily: 'Every day',
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  every4weeks: 'Every 4 weeks',
  monthly: 'Every month',
  yearly: 'Every year',
}
