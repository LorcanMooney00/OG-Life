import { useState } from 'react'
import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { addDays, toYmd } from '../../lib/date'
import type { CalendarEvent } from '../../types'
import { DayGroup, Earlier } from './DayGroup'

/** The seven days of a week with their plans, from today on in this one. */
export function WeekDays({
  monday,
  today,
  days,
  onOpen,
  onAdd,
  onEdit,
}: {
  monday: Date
  today: Date
  days: Map<string, EventOccurrence[]>
  onOpen: (date: Date) => void
  onAdd: (date: Date) => void
  onEdit: (event: CalendarEvent, date: Date) => void
}) {
  const [showEarlier, setShowEarlier] = useState(false)
  const all = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const coming = all.filter((day) => toYmd(day) >= toYmd(today))
  const gone = all.length - coming.length
  const folds = gone > 0 && coming.length > 0
  return (
    <div>
      <h2 className="sr-only">The days</h2>
      {folds && (
        <Earlier
          days={gone}
          shown={showEarlier}
          onToggle={() => setShowEarlier(!showEarlier)}
        />
      )}
      {(folds && !showEarlier ? coming : all).map((date) => (
        <DayGroup
          key={toYmd(date)}
          date={date}
          today={today}
          plans={days.get(toYmd(date))}
          onOpen={onOpen}
          onAdd={onAdd}
          onEdit={onEdit}
        />
      ))}
    </div>
  )
}
