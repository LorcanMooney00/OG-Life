import { useEver } from '../../hooks/useEver'
import { tickReminder, type Reminders } from '../../lib/reminderList'
import type { DatedReminder, Reminder } from '../../lib/reminders'
import { whenDue } from '../../lib/reminderWords'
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
  const { reminder, overdue } = on
  // Its room is kept once it is ticked, or what is under it might move up.
  const wasOverdue = useEver(overdue)
  return (
    <TickLine
      name={reminder.title}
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
          <b>{reminder.title}</b>{' '}
          {wasOverdue && <small className="overdue">Overdue</small>}
        </span>
      </button>
    </TickLine>
  )
}
