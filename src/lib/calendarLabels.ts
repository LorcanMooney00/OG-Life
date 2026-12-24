import type { CalendarEvent } from '../types'
import { formatClockTime, parseYmd } from './date'

export const repeats: Record<CalendarEvent['recurrence'], string> = {
  none: 'Never',
  daily: 'Every day',
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  every4weeks: 'Every 4 weeks',
  monthly: 'Every month',
  yearly: 'Every year',
}

/** The choices for something that is to be done in a week, not on a day. */
export const weekRepeats = {
  none: 'Once',
  weekly: repeats.weekly,
  biweekly: repeats.biweekly,
}

const shortDate = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
})

const line = (parts: (string | false | null | undefined)[]) => {
  const words = parts.filter(Boolean).join(' · ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const until = ({ endTime }: CalendarEvent) =>
  endTime && 'until ' + formatClockTime(endTime)

/** "Sam · until 21:00": as much as somebody needs at a glance. */
export function atAGlance(event: CalendarEvent, who: string | false) {
  return line([who, until(event)])
}

/** "Sam · until 21:00 · every week". Empty for an ordinary shared plan. */
export function details(event: CalendarEvent, who: string | false) {
  return line([
    who,
    until(event),
    event.recurrence !== 'none' && repeats[event.recurrence].toLowerCase(),
    event.recurrenceEndDate &&
      'ends ' + shortDate.format(parseYmd(event.recurrenceEndDate)),
    event.isAnniversary && 'anniversary',
  ])
}
