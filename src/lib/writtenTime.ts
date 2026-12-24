import type { CalendarEvent } from '../types'
import { formatClockTime } from './date'

type Timed = Pick<CalendarEvent, 'title' | 'eventTime' | 'endTime'>

/** "15:30", "3pm" and "3.30 p.m.", or only an hour beside another time. */
const TIME = String.raw`(\d{1,2})(?:([:.])([0-5]\d))?(?:\s?([ap])\.?m\b\.?)?`
const START = String.raw`(^|[\s(])(?:(?:at|from|@)\s?)?`
const UNTIL = String.raw`(\s?(?:[-–—]|to|till?|until)\s?)`
const END = String.raw`(?=$|[\s,;!?)]|[.:](?:\s|$))`
const written = new RegExp(`${START}${TIME}(?:${UNTIL}${TIME})?${END}`, 'gi')

type Clock = { hour: string; sign?: string; minutes?: string; half?: string }

const clock = ([hour, sign, minutes, half]: string[]): Clock | null =>
  hour ? { hour, sign, minutes, half: half?.toLowerCase() } : null

/** A bare number could be anything, and 15.30 could be a price. */
const isClear = ({ sign, half }: Clock) => sign === ':' || !!half

function inFull({ hour, minutes = '00', half }: Clock) {
  let h = Number(hour)
  if (h > 23) return null
  if (half && h <= 12) h = (h % 12) + (half === 'p' ? 12 : 0)
  // Few plans are at 3:30 at night, and 03:30 still says so.
  else if (!half && /^[1-6]$/.test(hour)) h += 12
  return String(h).padStart(2, '0') + ':' + minutes
}

/** "7-9pm" starts in the evening too, but "11-1pm" in the morning. */
function startOf(start: Clock, until: Clock, end: string) {
  if (start.half) return inFull(start)
  const alike = inFull({ ...start, half: until.half })
  if (alike && alike < end) return alike
  const morning = inFull({ ...start, half: 'a' })
  if (morning && morning < end && morning >= '07:00') return morning
  return isClear(start) ? inFull(start) : null
}

/** The 9 in "19:00-9" is the next one that comes round on the clock. */
function nextAfter(start: string, { hour, minutes = '00' }: Clock) {
  const hours = [Number(hour), Number(hour) + 12].filter((h) => h < 24)
  const times = hours.map((h) => String(h).padStart(2, '0') + ':' + minutes)
  return times.find((time) => time > start) ?? null
}

/** When it starts and ends. One of the two has to be clear. */
function fromTo(start: Clock, until: Clock) {
  if (isClear(until)) {
    const end = inFull(until)
    return [end && startOf(start, until, end), end]
  }
  const both = !!start.sign && !!until.sign
  const from = isClear(start) || both ? inFull(start) : null
  return [from, from && nextAfter(from, until)]
}

/** "19:00 - 4 people" and "9:15 to 10 Main Street" say nothing of an end. */
const isLoose = ({ sign, half }: Clock, joined: string, after: string) =>
  !sign &&
  !half &&
  /^\s*(?:[-–—]|to)\s+$/i.test(joined) &&
  /^\s[\p{L}\d]/u.test(after)

/** A name once some of its words have been taken out. */
export const tidy = (words: string) =>
  words
    .replace(/\([\s,;:.!?–—-]*\)/g, ' ')
    .replace(/\s+(?=[,;.!?)]|\s)|,(?=\s*[,;.!?)])/g, '')
    .replace(/^[\s,;:.–—-]+|[\s,;:–—-]+$/g, '')

/**
 * Finds the time in "Dentist 15:30" or "Dinner 7-9pm", and takes it out of the
 * name. Words without a clear time in them stay as they are.
 */
export function readTime(words: string): Timed {
  const untimed = { title: words.trim(), eventTime: null, endTime: null }
  written.lastIndex = 0
  for (let at; (at = written.exec(words)); written.lastIndex = at.index + 1) {
    const start = clock(at.slice(2, 6))!
    const until = clock(at.slice(7, 11))
    const after = words.slice(at.index + at[0].length)
    const [eventTime, endTime] = until
      ? fromTo(start, until)
      : [isClear(start) ? inFull(start) : null, null]
    if (!eventTime) continue
    // A plan has to end on its own day, so a later end stays in the name, and so
    // does a number that may not be an end at all.
    if (
      until &&
      (!endTime || endTime <= eventTime || isLoose(until, at[6], after))
    )
      return { ...untimed, eventTime }
    const rest = words.slice(0, at.index) + (at[1] || ' ') + after
    const title = tidy(rest)
    return title ? { title, eventTime, endTime } : untimed
  }
  return untimed
}

/** "at 15:30" or "19:00–21:00", for the words as they are being written. */
export function timeIn(words: string) {
  const { eventTime, endTime } = readTime(words)
  if (!eventTime) return ''
  const last = endTime ?? eventTime
  const from = formatClockTime(eventTime)
  const time = endTime ? `${from}–${formatClockTime(last)}` : 'at ' + from
  // "7:30" may have been meant for the evening, unless it says "AM" already.
  const early = last < '12:00' && !/\p{L}/u.test(formatClockTime(last)!)
  return time + (early ? ' am' : '')
}
