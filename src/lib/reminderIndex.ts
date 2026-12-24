import { addressOf } from './addresses'
import { farDateFormat } from './date'
import { inDays, type Reminder } from './reminders'
import { asTitleAndNotes } from './reminderWords'

const longDay = farDateFormat({
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/** Every reminder with its day, which it opens. Those that are done come last. */
export function reminderIndex(reminders: Reminder[], today: Date) {
  const all = inDays(reminders, '', [])
  return [
    ...all.filter(({ reminder }) => !reminder.done),
    ...all.filter(({ reminder }) => reminder.done).reverse(),
  ].map(({ reminder, date, ymd }) => ({
    heading:
      (reminder.done ? 'Reminder, done · ' : 'Reminder · ') +
      longDay(date, today),
    title: asTitleAndNotes(reminder.title).title,
    all: reminder.title,
    url: addressOf('calendar', { date: ymd }),
  }))
}
