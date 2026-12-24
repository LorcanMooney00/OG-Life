import { addDays, parseYmd, toYmd } from './date'
import { isDone, isOn, pageOf, weekRhythms, type Goal } from './goals'

/**
 * An alert is kept as minutes from the start of the day a goal is for, so that it
 * moves along with the goal: -300 is 7 pm the evening before. For a week they
 * count from its Monday, and for an aim from the day to reach it by.
 */
const DAY = 1440

/** So many days from that day, at a time such as "19:00". */
export type AlertTime = { days: number; time: string }

export function alertTime(alert: number): AlertTime {
  const days = Math.floor(alert / DAY)
  const minutes = alert - days * DAY
  const time = [Math.floor(minutes / 60), minutes % 60]
  return { days, time: time.map((n) => String(n).padStart(2, '0')).join(':') }
}

export function alertAt({ days, time }: AlertTime) {
  const [hours, minutes] = time.split(':').map(Number)
  return days * DAY + hours * 60 + minutes
}

/**
 * The same time on a day that this kind of goal has: a week has seven, and any
 * other its own and the evening before. As in supabase/goal_alerts.sql.
 */
export function alertOn(kind: Goal['kind'], alert: number | null) {
  if (!alert) return alert
  if (kind === 'week') return alert < 0 ? alert + DAY : alert
  return alert >= DAY ? alert % DAY : alert
}

/** The alert of a goal that is changed into one of this kind. */
export function alertFor(goal: Goal, kind: Goal['kind']) {
  const { alert, start, until } = goal
  if (typeof alert !== 'number' || kind !== 'week' || goal.kind === 'week')
    return alertOn(kind, alert)
  // The day it was for is one of that week now, and the alert stays with it.
  const day = parseYmd((goal.kind === 'aim' && until) || start)
  return alertOn(kind, alert + ((day.getDay() + 6) % 7) * DAY)
}

/** An aim without a date has no day to send an alert on. */
export const canAlert = ({ kind, until }: Goal) => kind !== 'aim' || !!until

/** What a phone has kept since before there were bells doesn't say so at all. */
export const hasAlert = ({ alert }: Goal) => typeof alert === 'number'

function sentAt(page: string, alert: number) {
  const { days, time } = alertTime(alert)
  const date = addDays(parseYmd(page), days)
  const [hours, minutes] = time.split(':').map(Number)
  date.setHours(hours, minutes)
  return date
}

/**
 * When the next alert is sent. None for what is ticked or left out, as in
 * supabase/goal_alerts.sql.
 */
export function nextAlert(goal: Goal, now: Date): Date | null {
  const { kind, alert, start, repeat, until, done, skipped } = goal
  if (alert === null) return null
  const after = (page: string) => {
    const at = sentAt(page, alert)
    return at > now ? at : null
  }
  if (kind === 'aim') return until && !done.length ? after(until) : null
  const page = pageOf(kind, now)
  const first = parseYmd(page > start ? page : start)
  const last = repeat === 'once' ? start : until
  // Far enough for one that comes every month, however often it is ticked.
  const enough = 35 * (done.length + skipped.length + 2)
  for (let days = 0; days < enough; days += kind === 'week' ? 7 : 1) {
    const date = addDays(first, days)
    const day = toYmd(date)
    if (last && day > last) return null
    const at = isOn(goal, date) && !isDone(goal, day) && after(day)
    if (at) return at
  }
  return null
}

/** What to suggest for a goal that has none. */
export function usualAlert(goal: Goal, now: Date) {
  const usual =
    goal.kind === 'week'
      ? { days: 5, time: '10:00' }
      : // Every day, the evening before would be about something else.
        { days: goal.repeat in weekRhythms ? -1 : 0, time: '19:00' }
  const alert = alertAt(usual)
  if (nextAlert({ ...goal, alert }, now)) return alert
  // Too late for that, so within the hour.
  const days = goal.kind === 'week' ? (now.getDay() + 6) % 7 : 0
  return days * DAY + Math.min(now.getHours() + 1, 23) * 60
}
