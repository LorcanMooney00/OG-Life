import type { EventOccurrence } from './calendarOccurrences'

/** There so often that it says little about any one day. */
export const everyWeek = ({ event }: EventOccurrence) =>
  event.recurrence === 'weekly' || event.recurrence === 'daily'

/** What is only on this day, then what is there every week, each in its order. */
export const specialFirst = (plans: EventOccurrence[]) =>
  [...plans].sort((a, b) => +everyWeek(a) - +everyWeek(b))
