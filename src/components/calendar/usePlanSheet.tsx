import { useState } from 'react'
import { occurrenceNear } from '../../lib/calendarOccurrences'
import { parseYmd, toYmd } from '../../lib/date'
import { tickId } from '../../lib/eventChecks'
import { mergePlan } from '../../lib/planner'
import { addReminder } from '../../lib/reminderList'
import { dayOf, type Reminder } from '../../lib/reminders'
import { useSpace } from '../../lib/space'
import { weekOf } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import { EventSheet } from '../EventSheet'
import { ReminderSheet } from '../reminders/ReminderSheet'
import type { PlanPage } from './pages'

type Editor = { date: Date; event?: CalendarEvent; forWeek?: boolean }

/**
 * The forms for adding something with a day and for changing it, on both pages of
 * the Calendar.
 */
export function usePlanSheet({
  events,
  reminders,
  onChange,
  show,
}: Pick<PlanPage, 'events' | 'reminders' | 'onChange'> & {
  /**
   * Turns to what is new or has moved, or it would seem to be gone. A to-do for
   * any day of a week is told by the Monday of that week.
   */
  show: (date: Date, forWeek: boolean, id: string) => void
}) {
  const space = useSpace()
  const [editor, setEditor] = useState<Editor | null>(null)
  const [reminder, openReminder] = useState<Reminder | null>(null)
  const add = (event: CalendarEvent) => onChange([...events, event])
  const save = (edited: CalendarEvent, opened: CalendarEvent) => {
    const { event: shown, date } = editor!
    const event = events.find((ev) => ev.id === edited.id)
    const next = event ? mergePlan(event, opened, edited) : edited
    const open = occurrenceNear(shown ?? next, toYmd(date))
    const ymd = shown ? occurrenceNear(next, open) : next.eventDate
    if (!shown || ymd !== open || !!shown.forWeek !== !!next.forWeek)
      show(parseYmd(ymd), !!next.forWeek, next.id)
    // Saving something that a partner has just deleted puts it back.
    if (!event) return add(next)
    onChange(events.map((ev) => (ev.id === next.id ? next : ev)))
    // Ticks go by the day once something repeats. This one follows it, but only
    // within its week, or it would tick what nobody has done.
    const tick = tickId(next, ymd)
    if (
      tick !== tickId(event, open) &&
      space.ticks.has(tickId(event, open)) &&
      weekOf(ymd) === weekOf(open)
    )
      space.setTicked([tick], next.title, true)
  }
  const showReminder = (reminder: Reminder) =>
    show(parseYmd(dayOf(reminder)), false, reminder.id)
  return {
    add,
    /** Opens an empty form for that day, or for any day of its week. */
    write: (date: Date, forWeek?: boolean) => setEditor({ date, forWeek }),
    edit: (event: CalendarEvent, date: Date) => setEditor({ event, date }),
    openReminder,
    sheet: reminder ? (
      <ReminderSheet
        reminder={reminder}
        reminders={reminders}
        onMoved={showReminder}
        onClose={() => openReminder(null)}
      />
    ) : (
      editor && (
        <EventSheet
          date={toYmd(editor.date)}
          event={editor.event}
          forWeek={editor.forWeek}
          onClose={() => setEditor(null)}
          onSave={save}
          onRemind={
            editor.event || editor.forWeek
              ? undefined
              : (reminder) => {
                  addReminder(reminders, reminder)
                  showReminder(reminder)
                }
          }
          onDelete={
            editor.event &&
            (() => onChange(events.filter((ev) => ev.id !== editor.event?.id)))
          }
        />
      )
    ),
  }
}
