import { useState } from 'react'
import { useDraftLine } from '../../hooks/useDraftLine'
import { dateFormat, parseYmd, toYmd } from '../../lib/date'
import {
  goalFromDraft,
  nextWeekday,
  readLine,
  withOther,
} from '../../lib/draftGoal'
import {
  hasWeekday,
  pageOf,
  rhythmsOf,
  type Goal,
  type Rhythm,
} from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { WritingLine, type Kept } from '../WritingLine'
import { LockSwitch } from './LockSwitch'
import { OtherWeeks } from './OtherWeeks'
import { WhichWeekday } from './WhichWeekday'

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
const dayAndMonth = dateFormat({ day: 'numeric', month: 'short' })

/** The next line to write a goal on. It is private unless that is changed. */
export function GoalDraft({
  kind,
  today,
  date = today,
  placeholder,
  kept,
  onWrite,
  ...input
}: {
  kind: Goal['kind']
  today: Date
  /** Any day of the page that is open, if that is another one. */
  date?: Date
  placeholder: string
  kept: Kept
  /** Two that take turns are written at once, the first to come first. */
  onWrite: (goals: Goal[]) => void
  'data-add-here'?: ''
}) {
  const { me, partners } = useSpace()
  const [drafts, setDrafts] = kept
  const page = pageOf(kind, date)
  const line = useDraftLine(kept, 'goals ' + kind, page, pageOf(kind, today))
  // An open lock stays behind on its line, so nothing is shared by accident.
  const [opened, setOpened] = useState('')
  const shared = opened === line

  const draft = drafts[line] ?? {}
  const keep = (more: typeof draft) =>
    setDrafts({ ...drafts, [line]: { ...draft, ...more } })
  const words = draft.text?.trim()
  // It was opened for the words that have been written or rubbed out.
  if (!words && shared) setOpened('')

  const make = (text?: string, choice?: Rhythm) =>
    goalFromDraft(
      { ...draft, text, choice },
      // Without a partner there is no lock to see it by.
      { kind, date, creator: me.id, shared: shared && partners.length > 0 },
    )
  const { goal, otherStart } = make(words, draft.choice as Rhythm)
  const choices = rhythmsOf[goal.kind] as Record<Rhythm, string>
  return (
    <WritingLine<Rhythm>
      {...input}
      // With a second line under it, a phone would go there instead of adding.
      enterKeyHint="go"
      page={line}
      kept={kept}
      noun={nouns[kind]}
      placeholder={placeholder}
      choices={kind === 'aim' ? undefined : choices}
      reads={(words) => readLine(words, kind, date).repeat}
      onWrite={(words, repeat) => {
        const { goal, otherStart } = make(words, repeat)
        onWrite(withOther(goal, draft.other, otherStart))
      }}
    >
      {words && hasWeekday(goal) && (
        <WhichWeekday
          start={goal.start}
          onPick={(weekday) =>
            keep({ weekday, start: toYmd(nextWeekday(date, weekday)) })
          }
        />
      )}
      {words && (otherStart || goal.start !== page) && (
        <p className="goal-start" role="status">
          Starts {weekdayAndDate(parseYmd(goal.start))}{' '}
          {otherStart && (
            <button type="button" onClick={() => keep({ start: otherStart })}>
              or {dayAndMonth(parseYmd(otherStart))}
            </button>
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
    </WritingLine>
  )
}
