import { useDraftLine } from '../../hooks/useDraftLine'
import { weekRepeats } from '../../lib/calendarLabels'
import { toYmd } from '../../lib/date'
import { newEvent } from '../../lib/newEvent'
import { weekName, weekOf } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import { WritingLine, type Kept } from '../WritingLine'

/** The line to write something on for any day of a week, unless that is over. */
export function TodoLine({
  monday,
  today,
  drafts,
  onAdd,
}: {
  monday: Date
  today: Date
  drafts: Kept
  onAdd: (event: CalendarEvent) => void
}) {
  const page = toYmd(monday)
  const thisWeek = weekOf(toYmd(today))
  const line = useDraftLine(drafts, 'week', page, thisWeek)
  return (
    <div hidden={page < thisWeek}>
      <WritingLine
        page={line}
        kept={drafts}
        noun="to-do"
        placeholder={'Add something for ' + weekName(monday, today)}
        choices={weekRepeats}
        onWrite={(title, recurrence) =>
          onAdd(newEvent({ title, eventDate: page, forWeek: true, recurrence }))
        }
      />
    </div>
  )
}
