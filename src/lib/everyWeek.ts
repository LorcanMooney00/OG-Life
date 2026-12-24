import type { Dated } from './byDay'

/** There every day from now on, which is no news on any one of them. */
export const everyDay = (on: Dated) =>
  'event' in on &&
  on.event.recurrence === 'daily' &&
  !on.event.recurrenceEndDate

/** There so often that it says little about any one day. */
export const everyWeek = (on: Dated) =>
  ('event' in on && on.event.recurrence === 'weekly') || everyDay(on)

/** The day it starts on. */
export const isStart = (on: Dated) =>
  'event' in on && on.ymd === on.event.eventDate

const howOften = (on: Dated) => +everyWeek(on) + +everyDay(on)

/** What is only on this day, then what is there every week, then every day. */
export const specialFirst = <T extends Dated>(things: T[]) =>
  [...things].sort((a, b) => howOften(a) - howOften(b))
