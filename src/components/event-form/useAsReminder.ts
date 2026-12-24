import { useState } from 'react'
import { whenToRemind, type When } from '../../lib/reminders'
import { asOneText, asTitleAndNotes } from '../../lib/reminderWords'
import type { EventDraft } from './useEventDraft'

/**
 * For writing a reminder on the slip of a new event. What was written or chosen
 * for the one is there for the other as well.
 */
export function useAsReminder(
  { draft, change, allDay, setAllDay }: EventDraft,
  startsAsOne: boolean,
) {
  const offer = (): When =>
    !allDay && draft.eventTime
      ? { ymd: draft.eventDate, time: draft.eventTime }
      : whenToRemind(draft.eventDate, new Date())
  const [offered, setOffered] = useState(() => (startsAsOne ? offer() : null))
  const [when, setWhen] = useState(offered)
  return {
    /** Its day and time, or null while it is an event. */
    when,
    setWhen,
    choose(isReminder: boolean) {
      const next = isReminder ? offer() : null
      setOffered(next)
      setWhen(next)
      change(
        isReminder
          ? { title: asOneText(draft), notes: '' }
          : asTitleAndNotes(draft.title),
      )
      if (!when || !offered) return
      // What was only offered means nothing to an event.
      const isTimed = when.time !== offered.time
      if (isTimed) setAllDay(false)
      if (isTimed || when.ymd !== offered.ymd)
        change({
          forWeek: false,
          eventDate: when.ymd,
          ...(isTimed && { eventTime: when.time }),
        })
    },
  }
}
