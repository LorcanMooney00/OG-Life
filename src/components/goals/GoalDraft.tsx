import { useState } from 'react'
import { addDays, dateFormat, parseYmd, toYmd } from '../../lib/date'
import { goalFromDraft, withOther } from '../../lib/draftGoal'
import {
  hasWeekday,
  pageOf,
  rhythmsOf,
  weekdayOf,
  type Goal,
  type Rhythm,
} from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { WritingLine, type Kept } from '../WritingLine'
import { LockSwitch } from './LockSwitch'
import { OtherWeeks } from './OtherWeeks'
import type { GoalLineState } from './useGoalLine'

const nouns = {
  day: 'goal',
  week: 'week goal',
  month: 'month goal',
  aim: 'aim',
}
const weekdayAndDate = dateFormat({
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

/**
 * The next line to write a goal on, with what there is to choose in one row under
 * it. The goal is private unless that is changed.
 */
export function GoalDraft({
  kind,
  today,
  date = today,
  placeholder,
  at: { line, id, shown, ask },
  kept,
  onWrite,
  ...input
}: {
  kind: Goal['kind']
  today: Date
  /** Any day of the page that is open, if that is another one. */
  date?: Date
  placeholder: string
  at: GoalLineState
  kept: Kept
  /** Two that take turns are written at once, the first to come first. */
  onWrite: (goals: Goal[]) => void
  'data-add-here'?: ''
}) {
  const { me, partners } = useSpace()
  const [drafts, setDrafts] = kept
  // An open lock stays behind on its line, so nothing is shared by accident.
  const [opened, setOpened] = useState('')
  const shared = opened === line

  const draft = drafts[line] ?? {}
  const keep = (more: typeof draft) =>
    setDrafts({ ...drafts, [line]: { ...draft, ...more } })
  const words = draft.text?.trim()
  // It was opened for the words that have been written or rubbed out.
  if (!words && shared) setOpened('')
  if (!shown) return null

  const { goal, otherStart } = goalFromDraft(
    { ...draft, choice: draft.choice as Rhythm },
    // Without a partner there is no lock to see it by.
    { kind, date, creator: me.id, shared: shared && partners.length > 0 },
  )
  const { start, repeat } = goal
  const firstDays = Array.from({ length: otherStart ? 14 : 7 }, (_, i) =>
    addDays(date, i),
  )
  return (
    <WritingLine
      {...input}
      id={id}
      // With a second line under it, a phone would go there instead of adding.
      enterKeyHint="go"
      page={line}
      kept={kept}
      noun={nouns[kind]}
      placeholder={placeholder}
      // It stays when the words on it are rubbed out.
      onFocus={ask}
      onWrite={() => onWrite(withOther(goal, draft.other, otherStart))}
    >
      {words && (kind !== 'aim' || partners.length > 0) && (
        <p className="goal-answers">
          {kind !== 'aim' && (
            <select
              aria-label="How often"
              value={repeat}
              onChange={(e) => keep({ choice: e.target.value })}
            >
              {Object.entries(rhythmsOf[goal.kind]).map(([rhythm, name]) => (
                <option key={rhythm} value={rhythm}>
                  {name}
                </option>
              ))}
            </select>
          )}
          {hasWeekday(goal) ? (
            <select
              aria-label="First day"
              value={start}
              onChange={({ target: { value } }) =>
                keep({ weekday: weekdayOf(value), start: value })
              }
            >
              {firstDays.map((day) => (
                <option key={toYmd(day)} value={toYmd(day)}>
                  {weekdayAndDate(day)}
                </option>
              ))}
            </select>
          ) : (
            start !== pageOf(kind, date) && (
              <span role="status">
                Starts {weekdayAndDate(parseYmd(start))}
              </span>
            )
          )}
          {partners.length > 0 && (
            <LockSwitch
              shared={shared}
              onChange={(shared) => setOpened(shared ? line : '')}
              words={
                !shared
                  ? 'Just me'
                  : partners.length > 1
                    ? 'All of us'
                    : 'Both of us'
              }
            />
          )}
        </p>
      )}
      {words && otherStart && (
        <OtherWeeks
          words={draft.other}
          start={weekdayAndDate(parseYmd(otherStart))}
          onChange={(other) => keep({ other })}
        />
      )}
    </WritingLine>
  )
}
