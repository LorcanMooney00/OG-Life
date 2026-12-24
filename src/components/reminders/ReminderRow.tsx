import { useAtOpening } from '../../hooks/useAtOpening'
import { tickReminder, type Reminders } from '../../lib/reminderList'
import type { DatedReminder, Reminder } from '../../lib/reminders'
import { asTitleAndNotes, whenDue } from '../../lib/reminderWords'
import { Icon } from '../Design'
import { TickLine } from '../EventCheck'

/** A reminder among the plans of a day. Pressing its words opens its form. */
export function ReminderRow({
  on,
  reminders,
  onOpen,
}: {
  on: DatedReminder
  reminders: Reminders
  onOpen: (reminder: Reminder) => void
}) {
  const { reminder, overdue, first } = on
  const { title, notes } = asTitleAndNotes(reminder.title)
  const saysSo = useAtOpening(overdue) || first
  return (
    <TickLine
      name={title}
      checked={reminder.done}
      onTick={() => tickReminder(reminders, reminder)}
    >
      <button
        className="cal-event"
        data-plan={reminder.id}
        data-kind="together"
        data-reminder=""
        data-overdue={overdue || undefined}
        onClick={() => onOpen(reminder)}
      >
        <span className="cal-time">{whenDue(on)}</span>
        <span className="cal-description">
          <Icon name="bell" size={15} />
          <span className="sr-only">Reminder: </span>
          <b>{title}</b> {saysSo && <small className="overdue">Overdue</small>}
          {notes && <span className="cal-note">{notes}</span>}
        </span>
      </button>
    </TickLine>
  )
}
