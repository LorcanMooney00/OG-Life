import type { Dated } from '../../lib/byDay'
import type { Reminders } from '../../lib/reminderList'
import type { Reminder } from '../../lib/reminders'
import type { CalendarEvent } from '../../types'
import { ReminderRow } from '../reminders/ReminderRow'
import { EventRow } from './EventRow'

/** What can be done with the things on a day. */
export type RowActions = {
  reminders: Reminders
  onEdit: (event: CalendarEvent, date: Date) => void
  onOpenReminder: (reminder: Reminder) => void
}

/** A plan or a reminder, with its box to tick. */
export function DayRow({
  on,
  pencil,
  often,
  reminders,
  onEdit,
  onOpenReminder,
}: RowActions & { on: Dated; pencil?: boolean; often?: boolean }) {
  return 'event' in on ? (
    <EventRow
      event={on.event}
      ymd={on.ymd}
      pencil={pencil}
      often={often}
      onEdit={() => onEdit(on.event, on.date)}
    />
  ) : (
    <ReminderRow on={on} reminders={reminders} onOpen={onOpenReminder} />
  )
}
