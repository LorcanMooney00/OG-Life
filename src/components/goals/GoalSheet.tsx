import { useState } from 'react'
import { changeGoal, type Answers } from '../../lib/changeGoal'
import { toYmd } from '../../lib/date'
import {
  endBefore,
  isOn,
  newGoal,
  pageOf,
  rhythms,
  weekRhythms,
  without,
  type Goal,
  type Rhythm,
} from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { Sheet, SheetClose } from '../Design'
import { Choices } from './Choices'
import { SharedWith } from './SharedWith'
import { skipName, weekChoices } from './slipWords'
import '../../books/goals-sheet.css'

const kinds = {
  day: 'On a day',
  week: 'Any day of a week',
  aim: 'To aim for',
}

/** The slip of paper a goal is written or changed on. */
export function GoalSheet({
  goal,
  date,
  onChange,
  onClose,
}: {
  /** Left out to write a new one. */
  goal?: Goal
  /** The page it was opened on. */
  date: Date
  /** The goal as it is now, or null once it is erased. The toast says `undo`. */
  onChange: (goal: Goal | null, undo?: string) => void
  onClose: () => void
}) {
  const { me } = useSpace()
  const [today] = useState(() => new Date())
  const [blank] = useState(() =>
    newGoal({ title: '', creator: me.id, kind: 'day', start: toYmd(date) }),
  )
  const now = goal ?? blank
  // Only what is changed here is saved, whatever a partner changes meanwhile.
  const [answers, setAnswers] = useState<Answers>({})
  const answer = (more: Answers) => setAnswers({ ...answers, ...more })
  const draft = { ...now, ...answers }
  const next = changeGoal(now, answers, date, today)
  const repeats = draft.kind === 'week' ? weekRhythms : rhythms
  const title = goal ? 'Edit goal' : 'New goal'
  const page = pageOf(now.kind, date)
  const unsaved = (Object.keys(answers) as (keyof Answers)[]).some(
    (key) => answers[key] !== now[key],
  )
  // A date that is being typed only settles once it is finished.
  const [typing, setTyping] = useState(false)
  const start = typing ? draft.start : next.start
  return (
    <Sheet title={title} onClose={onClose} unsaved={unsaved}>
      <form
        className="form-stack event-form goal-form"
        onSubmit={(e) => {
          e.preventDefault()
          onChange(next)
          onClose()
        }}
      >
        <div className="event-header">
          <SheetClose>Cancel</SheetClose>
          <h2>{title}</h2>
          <button
            className="primary"
            aria-label="Save goal"
            disabled={!next.title}
          >
            Save
          </button>
        </div>
        <label className="event-title">
          <span className="sr-only">Goal</span>
          <input
            required
            value={draft.title}
            maxLength={240}
            placeholder="What do you want to do?"
            onChange={(e) => answer({ title: e.target.value })}
          />
        </label>
        <Choices
          legend="When"
          name="kind"
          choices={kinds}
          value={draft.kind}
          onChange={(kind) => answer({ kind })}
        />
        <div className="event-schedule">
          {draft.kind !== 'aim' && (
            <>
              <label>
                How often
                <select
                  value={draft.repeat}
                  onChange={(e) => answer({ repeat: e.target.value as Rhythm })}
                >
                  {Object.entries(repeats).map(([rhythm, name]) => (
                    <option key={rhythm} value={rhythm}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {next.repeat !== 'once'
                  ? 'Starts'
                  : draft.kind === 'week'
                    ? 'Week'
                    : 'Date'}
                {draft.kind === 'week' ? (
                  <select
                    value={next.start}
                    onChange={(e) => answer({ start: e.target.value })}
                  >
                    {weekChoices(next.start, today).map(([monday, name]) => (
                      <option key={monday} value={monday}>
                        {name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="date"
                    required
                    value={start}
                    onKeyDown={() => setTyping(true)}
                    onBlur={() => setTyping(false)}
                    onChange={(e) => answer({ start: e.target.value })}
                  />
                )}
              </label>
            </>
          )}
          {next.kind === 'aim' ? (
            <label>
              Reach it by
              <input
                type="date"
                min={next.start}
                value={draft.until ?? ''}
                onChange={(e) => answer({ until: e.target.value || null })}
              />
            </label>
          ) : (
            next.repeat !== 'once' && (
              <label>
                Ends
                <input
                  type="date"
                  min={next.start}
                  value={next.until ?? ''}
                  onChange={(e) => answer({ until: e.target.value || null })}
                />
              </label>
            )
          )}
        </div>
        <SharedWith
          goal={goal}
          shared={draft.shared}
          onChange={(shared) => answer({ shared })}
        />
        {goal && (
          <div className="field-pair">
            {goal.repeat !== 'once' && isOn(goal, date) && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  onChange(without(goal, page), goal.title + ' skipped')
                  onClose()
                }}
              >
                {'Skip ' + skipName(goal.kind, date, today)}
              </button>
            )}
            <button
              type="button"
              className="danger"
              onClick={() => {
                onChange(endBefore(goal, page), goal.title + ' erased')
                onClose()
              }}
            >
              Erase
            </button>
          </div>
        )}
      </form>
    </Sheet>
  )
}
