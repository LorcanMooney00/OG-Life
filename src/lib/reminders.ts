import { addDays, parseYmd, toYmd } from './date'
import { createId } from './id'

/** Something for a day and a time, when both people get an alert. */
export type Reminder = {
  id: string
  title: string
  /** The moment of that alert, as `toISOString` writes it. */
  due: string
  done: boolean
}

export const newReminder = (title: string, due: string): Reminder => ({
  id: createId(),
  title,
  due,
  done: false,
})

/** The day it is due, by the clock of this device. */
export const dayOf = ({ due }: Reminder) => toYmd(new Date(due))
/** The time it is due, like "16:50". */
export const timeOf = ({ due }: Reminder) =>
  new Date(due).toTimeString().slice(0, 5)
export const dueAt = (ymd: string, time: string) =>
  new Date(ymd + 'T' + time).toISOString()

/** From its time on, until it is ticked. */
export const isOverdue = ({ due, done }: Reminder, now: Date) =>
  !done && Date.parse(due) <= +now

/** As a form asks for it: "2026-12-26" and "16:50". */
export type When = { ymd: string; time: string }

/** Nine in the morning, or the next full hour if that day is today or over. */
export function whenToRemind(ymd: string, now: Date): When {
  const isLater = ymd > toYmd(now)
  if (!isLater && now.getHours() < 23)
    return {
      ymd: toYmd(now),
      time: String(now.getHours() + 1).padStart(2, '0') + ':00',
    }
  return { ymd: isLater ? ymd : toYmd(addDays(now, 1)), time: '09:00' }
}

/** A reminder among what else there is on a day. */
export type DatedReminder = {
  reminder: Reminder
  /** The day it is listed on. */
  date: Date
  ymd: string
  /** Its own time of day, wherever it is listed. */
  time: string
  overdue: boolean
  /** It comes before the rest of that day. */
  first: boolean
}

/**
 * All of them for a list of days, soonest first: each on its own day, except that
 * those in `first` are at the top of today. The last two are lists of ids.
 */
export function inDays(
  reminders: Reminder[],
  today: string,
  overdue: string[],
  first: string[] = [],
): DatedReminder[] {
  return [...reminders]
    .sort((a, b) => Date.parse(a.due) - Date.parse(b.due))
    .map((reminder) => {
      const isFirst = first.includes(reminder.id)
      const ymd = isFirst ? today : dayOf(reminder)
      return {
        reminder,
        date: parseYmd(ymd),
        ymd,
        time: timeOf(reminder),
        overdue: overdue.includes(reminder.id),
        first: isFirst,
      }
    })
}
