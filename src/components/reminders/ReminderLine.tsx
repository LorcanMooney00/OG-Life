import type { ReactNode } from 'react'
import { useEver } from '../../hooks/useEver'
import { formatClockTime } from '../../lib/date'
import { tickReminder, type Reminders } from '../../lib/reminderList'
import type { DatedReminder, Reminder } from '../../lib/reminders'
import { whenDue } from '../../lib/reminderWords'
import { Icon } from '../Design'
import { TickLine } from '../EventCheck'
import { PlanText } from '../PlanLine'

/** A reminder on the Overview. Its words open its form. */
export function ReminderLine({
  on,
  when,
  fresh,
  reminders,
  onOpen,
}: {
  on: DatedReminder
  /** In a list of days, which one it is on. Then its time is said as well. */
  when?: ReactNode
  /** Only just written. */
  fresh?: boolean
  reminders: Reminders
  onOpen: (reminder: Reminder) => void
}) {
  const { reminder, time, overdue } = on
  const wasOverdue = useEver(overdue)
  return (
    <TickLine
      name={reminder.title}
      checked={reminder.done}
      onTick={() => tickReminder(reminders, reminder)}
    >
      <button
        className="writing-line plan-line"
        data-plan={reminder.id}
        data-overdue={overdue || undefined}
        data-fresh={fresh || undefined}
        onClick={() => onOpen(reminder)}
      >
        <small>{when ?? whenDue(on)}</small>
        <PlanText
          note={
            <>
              <Icon name="bell" size={15} />
              <span className="sr-only">Reminder </span>
              {when
                ? formatClockTime(time)
                : wasOverdue && <span className="overdue">Overdue</span>}
            </>
          }
        >
          {reminder.title}
        </PlanText>
      </button>
    </TickLine>
  )
}
