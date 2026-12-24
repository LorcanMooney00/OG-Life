import { isTooLate, type Reminder } from './reminders'
import { asTitleAndNotes } from './reminderWords'

/** The reminders, and how to change them, on whichever page they are. */
export type Reminders = {
  all: Reminder[]
  /** With the name of one that was deleted, for the slip that offers Undo. */
  onChange: (next: Reminder[], deleted?: string) => void
}

/**
 * A reminder as it is `now`, with only what was changed in a form that has been
 * open for a while. With a new time that is not over it is no longer ticked, or
 * nobody would get an alert.
 */
export function mergeReminder(
  now: Reminder,
  opened: Reminder,
  edited: Reminder,
  today = new Date(),
): Reminder {
  const isMoved = edited.due !== opened.due
  return {
    ...now,
    title: edited.title === opened.title ? now.title : edited.title,
    due: isMoved ? edited.due : now.due,
    done: now.done && (!isMoved || isTooLate(edited.due, today)),
  }
}

export const addReminder = ({ all, onChange }: Reminders, reminder: Reminder) =>
  onChange([...all, reminder])

const put = ({ all, onChange }: Reminders, next: Reminder) =>
  onChange(all.map((other) => (other.id === next.id ? next : other)))

export const tickReminder = (reminders: Reminders, reminder: Reminder) =>
  put(reminders, { ...reminder, done: !reminder.done })

export function saveReminder(
  reminders: Reminders,
  opened: Reminder,
  edited: Reminder,
) {
  const now = reminders.all.find(({ id }) => id === opened.id)
  // A partner may have deleted it. If that has arrived here, saving puts it back,
  // and if it hasn't, it goes the next time the list is loaded.
  if (now) put(reminders, mergeReminder(now, opened, edited))
  else addReminder(reminders, mergeReminder(opened, opened, edited))
}

export const removeReminder = (
  { all, onChange }: Reminders,
  { id, title }: Reminder,
) =>
  onChange(
    all.filter((other) => other.id !== id),
    asTitleAndNotes(title).title,
  )
