import { useDraftLine } from '../../hooks/useDraftLine'
import { isBegun } from '../../lib/draftLine'
import { pageOf, type Goal } from '../../lib/goals'
import type { Kept } from '../WritingLine'

/** The line that was asked for on a page, one at a time, and what asks for it. */
export type Asked = [string, (line: string) => void]
export type GoalLineState = ReturnType<typeof useGoalLine>

/** The line to write a goal on. It is only there once asked for, or begun. */
export function useGoalLine(
  kind: Goal['kind'],
  { date, today }: { date: Date; today: Date },
  kept: Kept,
  [asked, ask]: Asked,
) {
  const now = pageOf(kind, today)
  const line = useDraftLine(kept, 'goals ' + kind, pageOf(kind, date), now)
  const begun = isBegun(kept[0], line)
  const shown = begun || asked === line
  return {
    line,
    id: 'new-goal-' + kind,
    begun,
    shown,
    ask: () => ask(line),
    turn: () => ask(shown ? '' : line),
  }
}
