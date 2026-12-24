import { weekdayOf } from '../../lib/draftGoal'
import { PenChoices } from '../PenChoices'
import { weekdays } from './slipWords'

/** The day of the week a goal comes on. */
export function WhichWeekday({
  start,
  onPick,
}: {
  /** Its first day. */
  start: string
  /** Monday is 0. */
  onPick: (weekday: number) => void
}) {
  return (
    <PenChoices
      legend="On which day"
      name="weekday"
      choices={weekdays}
      picked={weekdayOf(start)}
      onPick={onPick}
    />
  )
}
