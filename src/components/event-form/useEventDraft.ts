import { useState } from 'react'
import { newEvent } from '../../lib/newEvent'
import { endSeries, forAnyDay, weekOf } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'

/** What saving would keep, without the answers that no longer apply. */
function finished(draft: CalendarEvent, allDay: boolean): CalendarEvent {
  const plan = {
    ...draft,
    forWeek: !!draft.forWeek,
    title: draft.title.trim(),
    notes: draft.notes.trim(),
    assignedTo: draft.assignedTo ?? null,
    eventTime: allDay ? null : draft.eventTime,
    endTime: allDay ? null : (draft.endTime ?? null),
  }
  return plan.forWeek ? forAnyDay(plan) : plan
}

/** The answers on the form of an event, and what saving would keep of them. */
export function useEventDraft({
  date,
  startTime,
  forWeek,
  event,
}: {
  date: string
  startTime?: string
  forWeek?: boolean
  event?: CalendarEvent
}) {
  const [draft, setDraft] = useState<CalendarEvent>(
    () =>
      event ??
      newEvent({
        eventDate: forWeek ? weekOf(date) : date,
        eventTime: startTime ?? null,
        forWeek,
      }),
  )
  const [allDay, setAllDay] = useState(!draft.eventTime)
  const plan = finished(draft, allDay)
  const next = event ? endSeries(event, plan, date) : plan
  const [original] = useState(next)
  return {
    /** What it was before, if it is not new. */
    event,
    draft,
    change: (changes: Partial<CalendarEvent>) =>
      setDraft((draft) => ({ ...draft, ...changes })),
    allDay,
    setAllDay,
    /** To be done on any day of a week. */
    anyDay: !!draft.forWeek,
    plan,
    /** The same, but what repeats may only stop, not become something else. */
    next,
    original,
    unsaved: (Object.keys(next) as (keyof CalendarEvent)[]).some(
      (key) => next[key] !== original[key],
    ),
    endsTooEarly:
      !!next.endTime &&
      !!next.eventTime &&
      next.endTime <= next.eventTime.slice(0, 5),
  }
}
export type EventDraft = ReturnType<typeof useEventDraft>
