/** For a field with a date in it, as a year has four digits. The server takes no other. */
export const LAST_YMD = '9999-12-31'

export function toYmd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Parse a `YYYY-MM-DD` into a local-midnight Date (avoids UTC drift). */
export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d)
  c.setDate(c.getDate() + n)
  return c
}

export function startOfDay(d: Date): Date {
  const c = new Date(d)
  c.setHours(0, 0, 0, 0)
  return c
}

export function endOfDay(d: Date): Date {
  const c = new Date(d)
  c.setHours(23, 59, 59, 999)
  return c
}

/** “Mon · 11 May” — short, scannable label for dashboard rows. */
export function formatShortDayLabel(d: Date): string {
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

/**
 * A way to write dates, to be made once: making one takes far longer than using
 * it, and a list asks for hundreds. It works in UTC, so that it still names the
 * right day when a phone has changed time zone.
 */
export function dateFormat(options: Intl.DateTimeFormatOptions) {
  const format = new Intl.DateTimeFormat(undefined, {
    ...options,
    timeZone: 'UTC',
  })
  return (d: Date) =>
    format.format(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
}

/** The same, with the year as well for a day that is about a year away. */
export function farDateFormat(options: Intl.DateTimeFormatOptions) {
  const near = dateFormat(options)
  const far = dateFormat({ ...options, year: 'numeric' })
  return (d: Date, today: Date) =>
    (Math.abs(+d - +today) > 330 * 86_400_000 ? far : near)(d)
}

const clock = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
})

/** “Monday, 11 May” — used for the hero header on Home. */
export const formatLongDate = dateFormat({
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/** Whether this device writes its times with AM and PM. */
export const hasHalfDays = clock.resolvedOptions().hour12 === true

/** “2:30 PM” from a `HH:MM[:SS]` string; passthrough if parsing fails. */
export function formatClockTime(time: string | null): string | null {
  if (!time) return null
  try {
    const d = new Date(`2000-01-01T${time}Z`)
    return Number.isNaN(d.getTime()) ? time : clock.format(d)
  } catch {
    return time
  }
}

/** Friendly countdown for an anniversary that's `days` away from today. */
export function anniversaryCountdownLabel(days: number): string {
  if (days <= 0) return 'Today!'
  if (days === 1) return 'Tomorrow'
  return `In ${days} days`
}
