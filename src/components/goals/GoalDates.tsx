import { useState, type ReactNode } from 'react'
import type { Answers } from '../../lib/changeGoal'
import { LAST_YMD } from '../../lib/date'
import { hasWeekday, rhythmsOf, type Goal, type Rhythm } from '../../lib/goals'
import { pageChoices } from './slipWords'
import { WhichWeekday } from './WhichWeekday'

/** How often a goal comes, from when and until when. */
export function GoalDates({
  often,
  goal,
  picked,
  today,
  answer,
  children,
}: {
  /** How often, as it was picked. */
  often: Rhythm
  /** The goal as it would be saved. */
  goal: Goal
  /** The first day that was picked, which may not suit how often it comes. */
  picked?: string
  today: Date
  answer: (answers: Answers) => void
  /** What else there is to say about a goal that comes again. */
  children?: ReactNode
}) {
  // A date only settles on a day that suits once it has been typed in full.
  const [typing, setTyping] = useState(false)
  const { kind, start, repeat, until } = goal
  const lastDay = (name: string, none: string) => (
    <label>
      {name}
      <input
        type="date"
        min={start}
        max={LAST_YMD}
        value={until ?? ''}
        data-none={!until || undefined}
        onChange={(e) => answer({ until: e.target.value || null })}
      />
      {!until && <span>{none}</span>}
    </label>
  )
  if (kind === 'aim')
    return (
      <div className="event-schedule">{lastDay('Reach it by', 'No date')}</div>
    )
  const first = { day: 'Date', week: 'Week', month: 'Month' }[kind]
  return (
    <div>
      <div className="event-schedule">
        <label>
          How often
          <select
            value={often}
            onChange={(e) => answer({ repeat: e.target.value as Rhythm })}
          >
            {Object.entries(rhythmsOf[kind]).map(([rhythm, name]) => (
              <option key={rhythm} value={rhythm}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {often !== 'once' && hasWeekday(goal) && (
        <WhichWeekday start={start} onPick={(weekday) => answer({ weekday })} />
      )}
      <div className="event-schedule">
        <label>
          {repeat !== 'once' ? 'Starts' : first}
          {kind !== 'day' ? (
            <select
              value={start}
              onChange={(e) => answer({ start: e.target.value })}
            >
              {pageChoices(kind, start, today).map(([page, name]) => (
                <option key={page} value={page}>
                  {name}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="date"
              required
              max={LAST_YMD}
              value={typing ? (picked ?? start) : start}
              onKeyDown={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              onChange={(e) =>
                answer({ start: e.target.value, weekday: undefined })
              }
            />
          )}
        </label>
        {children}
        {often !== 'once' && lastDay('Ends', 'Never')}
      </div>
    </div>
  )
}
