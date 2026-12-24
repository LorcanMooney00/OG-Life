import { useRef, useState } from 'react'
import { changeGoal, readAnswers, type Answers } from '../../lib/changeGoal'
import { addDays, parseYmd, toYmd } from '../../lib/date'
import { withOther } from '../../lib/draftGoal'
import {
  endBefore,
  hasWeekday,
  isOn,
  newGoal,
  pageOf,
  without,
  type Goal,
} from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { Sheet, SheetClose } from '../Design'
import { GoalDates } from './GoalDates'
import { GoalKind } from './GoalKind'
import { SharedWith } from './SharedWith'
import { pageName } from './slipWords'
import '../../books/goals-sheet.css'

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
  /**
   * The goal as it is now, or nothing once it is erased. A new one can come with
   * another that it takes turns with. The toast says `undo`.
   */
  onChange: (goals: Goal[], undo?: string) => void
  onClose: () => void
}) {
  const { me } = useSpace()
  const [today] = useState(() => new Date())
  const [isNew] = useState(!goal)
  const [first] = useState(
    () =>
      goal ??
      newGoal({ title: '', creator: me.id, kind: 'day', start: toYmd(date) }),
  )
  const now = goal ?? first
  // Only these are changed, or it would undo what a partner does meanwhile.
  const [answers, setAnswers] = useState<Answers>({})
  const answer = (more: Answers) => setAnswers({ ...answers, ...more })
  const words = answers.title ?? now.title
  const next = changeGoal(
    now,
    isNew ? readAnswers(answers, date) : answers,
    date,
    today,
  )
  const unsaved =
    next.start !== now.start ||
    (Object.keys(answers) as (keyof Answers)[]).some(
      (key) => key !== 'weekday' && answers[key] !== now[key],
    )
  const stops = answers.repeat === 'once' && next.repeat !== 'once'
  const often = stops ? 'once' : next.repeat
  const gone = !goal && !isNew

  const form = useRef<HTMLFormElement>(null)
  const setKind = (kind: Goal['kind']) => {
    // The slip keeps its height, so the choices stay under the finger.
    form.current!.style.minHeight = form.current!.offsetHeight + 'px'
    answer({ kind })
  }
  const title = isNew ? 'New goal' : 'Edit goal'
  const [other, setOther] = useState('')
  const otherStart = next.start && toYmd(addDays(parseYmd(next.start), 7))
  const takesTurns =
    isNew &&
    hasWeekday(next) &&
    next.repeat === 'biweekly' &&
    // Or it would be over before it has begun.
    !(next.until && next.until < otherStart)
  const finish = (goals: Goal[], undo?: string) => {
    onChange(goals, undo)
    onClose()
  }
  const ended = endBefore(now, pageOf(now.kind, date))
  const comesAgain = now.repeat !== 'once'
  const canSkip =
    comesAgain && often !== 'once' && next.start !== '' && isOn(next, date)
  return (
    <Sheet
      title={title}
      onClose={onClose}
      unsaved={unsaved || (takesTurns && !!other.trim())}
    >
      <form
        ref={form}
        className="form-stack event-form goal-form"
        onSubmit={(e) => {
          e.preventDefault()
          finish(takesTurns ? withOther(next, other, otherStart) : [next])
        }}
      >
        <div className="event-header">
          <SheetClose>Cancel</SheetClose>
          <h2>{title}</h2>
          <button
            className="primary"
            aria-label="Save goal"
            disabled={!words.trim() || gone}
          >
            Save
          </button>
        </div>
        <label className="event-title">
          <span className="sr-only">Goal</span>
          <input
            // The slip puts the pen here, so a new one starts with its words.
            ref={(field) => {
              if (isNew) field?.setAttribute('autofocus', '')
            }}
            required
            value={words}
            maxLength={240}
            placeholder="What do you want to do?"
            onChange={(e) => answer({ title: e.target.value })}
          />
        </label>
        <GoalKind kind={next.kind} onChange={setKind} />
        <GoalDates
          often={often}
          goal={next}
          picked={answers.weekday === undefined ? answers.start : undefined}
          today={today}
          answer={answer}
        >
          {takesTurns && (
            <label>
              Other weeks
              <input
                value={other}
                maxLength={240}
                placeholder="Nothing"
                onChange={(e) => setOther(e.target.value)}
              />
            </label>
          )}
        </GoalDates>
        {(stops || (comesAgain && next.kind === 'aim')) && (
          <p className="series-note" role="status">
            {stops
              ? 'It stops after ' + pageName(next.kind, date, today) + '.'
              : 'The days it has been on will go, ticks too.'}
          </p>
        )}
        {!gone && (
          <SharedWith
            goal={isNew ? undefined : now}
            shared={next.shared}
            onChange={(shared) => answer({ shared })}
          />
        )}
        {gone ? (
          <p className="field-error" role="alert">
            This is no longer here.
          </p>
        ) : (
          !isNew && (
            <div className="goal-ends">
              {canSkip && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    finish(
                      [without(next, pageOf(next.kind, date))],
                      next.title + ' skipped',
                    )
                  }
                >
                  Skip {pageName(next.kind, date, today)}
                </button>
              )}
              <button
                type="button"
                className="danger"
                aria-describedby={ended ? 'goal-erase' : undefined}
                onClick={() =>
                  finish(ended ? [ended] : [], now.title + ' erased')
                }
              >
                Erase
              </button>
              {ended && (
                <p className="series-note" id="goal-erase">
                  Erasing leaves it on earlier {now.kind}s.
                </p>
              )}
            </div>
          )
        )}
      </form>
    </Sheet>
  )
}
