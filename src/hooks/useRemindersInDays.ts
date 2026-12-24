import { useMemo, useState } from 'react'
import { toYmd } from '../lib/date'
import { inDays, isOverdue, type Reminder } from '../lib/reminders'
import { useReopened } from './useReopened'

const idsOf = (reminders: Reminder[]) => reminders.map(({ id }) => id)

/**
 * The reminders for the top of today: those that were overdue when the page was
 * opened, also if they got here later. They stay there when they are ticked. One
 * that becomes overdue while the page is open does so in its own place.
 */
export function useOverdueFirst(reminders: Reminder[], now: Date) {
  const [opened, setOpened] = useState({
    at: now,
    /** Whether each one was done when it was first seen. */
    done: new Map<string, boolean>(),
  })
  const open = (at: Date) => setOpened({ at, done: new Map() })
  useReopened(() => open(new Date()))
  // With another day or time it is seen for the first time again.
  const seen = ({ id, due }: Reminder) => id + due
  const unseen = reminders.filter((r) => !opened.done.has(seen(r)))
  if (toYmd(opened.at) !== toYmd(now)) open(now)
  else if (unseen.length) {
    const done = unseen.map((r) => [seen(r), r.done] as const)
    setOpened({ ...opened, done: new Map([...opened.done, ...done]) })
  }
  return idsOf(
    reminders.filter(
      (r) =>
        Date.parse(r.due) <= +opened.at && opened.done.get(seen(r)) === false,
    ),
  )
}

/** Every reminder on its day, or at the top of today if its id is in `first`. */
export function useRemindersInDays(
  reminders: Reminder[],
  now: Date,
  first: string[] = [],
) {
  const today = toYmd(now)
  // As text, so that a minute which changes nothing gives the same list again.
  const overdue = idsOf(reminders.filter((r) => isOverdue(r, now))).join()
  const atTop = first.join()
  return useMemo(
    () => inDays(reminders, today, overdue.split(','), atTop.split(',')),
    [reminders, today, overdue, atTop],
  )
}
