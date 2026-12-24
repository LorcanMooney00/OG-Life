import { dateFormat, farDateFormat } from '../date'
import { relativeTime } from '../space'

const DAY = 86_400_000
const dayAndMonth = farDateFormat({ day: 'numeric', month: 'short' })
const month = dateFormat({ month: 'long' })
const monthAndYear = dateFormat({ month: 'long', year: 'numeric' })

const isRecent = (iso: string, now: Date) => +now - Date.parse(iso) < DAY

/** "just now", "3h ago", "23 Dec", or "28 Dec 2025" for a day long ago. */
export const since = (iso: string, now: Date) =>
  isRecent(iso, now)
    ? relativeTime(iso, now).replace('Just', 'just')
    : dayAndMonth(new Date(iso), now)

/** The same, to read on from what was done: "on 20 Dec". */
export const sinceThen = (iso: string, now: Date) =>
  (isRecent(iso, now) ? '' : 'on ') + since(iso, now)

/** The month a page is found under, with its year when that is another one. */
export const monthOf = (date: Date, now: Date) =>
  (date.getFullYear() === now.getFullYear() ? month : monthAndYear)(date)
