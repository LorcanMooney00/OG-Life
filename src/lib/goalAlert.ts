import { addDays, parseYmd, toYmd } from './date'
import {
  isDone,
  isOn,
  lastDayOf,
  pageOf,
  rhythmsOf,
  turn,
  type Goal,
} from './goals'

/**
 * An alert is kept as minutes from the start of the day a goal is for, so that it
 * moves along with the goal: -300 is 7 pm the evening before. For a week or a
 * month they count from its first day, and for an aim from the day to reach it by.
 */
const DAY = 1440
/** The 31st of a month, which is the last day of a shorter one. */
const LAST = 30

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
 * The same time on a day that this kind of goal has: a week and a month have their
 * own, and any other its day and the evening before. As in supabase/goal_alerts.sql.
 */
export function alertOn(kind: Goal['kind'], alert: number | null) {
  if (!alert) return alert
  if (kind !== 'week' && kind !== 'month')
    return alert >= DAY ? alert % DAY : alert
  const inside = alert < 0 ? alert + DAY : alert
  if (kind === 'week') return inside % (7 * DAY)
  return inside > LAST * DAY ? LAST * DAY + (inside % DAY) : inside
}

/** The alert of a goal that is changed into one of this kind. */
export function alertFor(goal: Goal, kind: Goal['kind']) {
  const { alert, start, until } = goal
  const isLong = kind === 'week' || kind === 'month'
  if (typeof alert !== 'number' || !isLong || goal.kind === kind)
    return alertOn(kind, alert)
  // The day it was for is one of that week or month now, and the alert stays with it.
  const day = parseYmd((goal.kind === 'aim' && until) || start)
  const before = kind === 'week' ? (day.getDay() + 6) % 7 : day.getDate() - 1
  return alertOn(kind, alert + before * DAY)
}

/** An aim without a date has no day to send an alert on. */
export const canAlert = ({ kind, until }: Goal) => kind !== 'aim' || !!until

/** What a phone has kept since before there were bells doesn't say so at all. */
export const hasAlert = ({ alert }: Goal) => typeof alert === 'number'

function sentAt(kind: Goal['kind'], page: string, alert: number) {
  const { days, time } = alertTime(alert)
  const first = parseYmd(page)
  const isLate = kind === 'month' && days >= lastDayOf(kind, first).getDate()
  const date = isLate ? lastDayOf(kind, first) : addDays(first, days)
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
    const at = sentAt(kind, page, alert)
    return at > now ? at : null
  }
  if (kind === 'aim') return until && !done.length ? after(until) : null
  const page = pageOf(kind, now)
  const last = repeat === 'once' ? start : until
  let date = parseYmd(page > start ? page : start)
  // Far enough for one that comes every month, however often it is ticked.
  const end = addDays(date, 35 * (done.length + skipped.length + 2))
  for (; date < end; date = turn(kind, date)) {
    const day = toYmd(date)
    if (last && day > last) return null
    const at = isOn(goal, date) && !isDone(goal, day) && after(day)
    if (at) return at
  }
  return null
}

/** What to suggest for a goal that has none. */
export function usualAlert(goal: Goal, now: Date) {
  const { kind, repeat } = goal
  // Every day, the evening before would be about something else.
  const before = repeat in rhythmsOf.week ? -1 : 0
  const [usual, days] = {
    week: [{ days: 5, time: '10:00' }, (now.getDay() + 6) % 7] as const,
    month: [{ days: 14, time: '10:00' }, now.getDate() - 1] as const,
    day: [{ days: before, time: '19:00' }, 0] as const,
    aim: [{ days: before, time: '19:00' }, 0] as const,
  }[kind]
  const alert = alertAt(usual)
  if (nextAlert({ ...goal, alert }, now)) return alert
  // Too late for that, so within the hour.
  return days * DAY + Math.min(now.getHours() + 1, 23) * 60
}
