import type { EventOccurrence } from './calendarOccurrences'

/** There every day from now on, which is no news on any one of them. */
export const everyDay = ({ event }: EventOccurrence) =>
  event.recurrence === 'daily' && !event.recurrenceEndDate

/** There so often that it says little about any one day. */
export const everyWeek = (plan: EventOccurrence) =>
  plan.event.recurrence === 'weekly' || everyDay(plan)

const howOften = (plan: EventOccurrence) => +everyWeek(plan) + +everyDay(plan)

/** What is only on this day, then what is there every week, then every day. */
export const specialFirst = (plans: EventOccurrence[]) =>
  [...plans].sort((a, b) => howOften(a) - howOften(b))
