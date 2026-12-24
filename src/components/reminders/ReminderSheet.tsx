import { useState, type FormEvent } from 'react'
import {
  removeReminder,
  saveReminder,
  type Reminders,
} from '../../lib/reminderList'
import { dayOf, dueAt, timeOf, type Reminder } from '../../lib/reminders'
import { onOneLine } from '../../lib/reminderWords'
import { useSpace } from '../../lib/space'
import { Sheet } from '../Design'
import { ReminderFields } from '../event-form/ReminderFields'
import { SlipTop } from '../event-form/SlipTop'

/** The form of a reminder that is there already. */
export function ReminderSheet({
  reminder,
  reminders,
  onMoved,
  onClose,
}: {
  reminder: Reminder
  reminders: Reminders
  /** It has another day now. */
  onMoved: (reminder: Reminder) => void
  onClose: () => void
}) {
  const { partners } = useSpace()
  const [title, setTitle] = useState(() => onOneLine(reminder.title))
  const [when, setWhen] = useState(() => ({
    ymd: dayOf(reminder),
    time: timeOf(reminder),
  }))
  const [opened] = useState({ title, ...when })
  const isRenamed = title.trim() !== opened.title.trim()
  const isMoved = when.ymd !== opened.ymd || when.time !== opened.time
  function save(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    // What was not changed here stays as it was written, to the second.
    const edited = {
      ...reminder,
      ...(isRenamed && { title: title.trim() }),
      ...(isMoved && { due: dueAt(when.ymd, when.time) }),
    }
    if (isRenamed || isMoved) saveReminder(reminders, reminder, edited)
    if (when.ymd !== opened.ymd) onMoved(edited)
    onClose()
  }
  return (
    <Sheet title="Reminder" onClose={onClose} unsaved={isRenamed || isMoved}>
      <form className="form-stack event-form" onSubmit={save}>
        <SlipTop
          heading="Reminder"
          noun="reminder"
          canSave={!!title.trim()}
          label={partners.length ? 'Remind us to' : 'Remind me to'}
          placeholder={partners.length ? 'Remind us to…' : 'Remind me to…'}
          maxLength={2000}
          words={title}
          onWords={setTitle}
        />
        <ReminderFields
          when={when}
          done={reminder.done && !isMoved}
          onChange={setWhen}
        />
        <button
          className="danger"
          type="button"
          onClick={() => {
            removeReminder(reminders, reminder)
            onClose()
          }}
        >
          Delete reminder
        </button>
      </form>
    </Sheet>
  )
}
