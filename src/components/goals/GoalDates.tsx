import { useState, type ReactNode } from 'react'
import { moveToWeekday, type Answers } from '../../lib/changeGoal'
import { hasWeekday } from '../../lib/draftGoal'
import { rhythms, weekRhythms, type Goal, type Rhythm } from '../../lib/goals'
import { weekChoices } from './slipWords'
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
  const forWeek = kind === 'week'
  return (
    <div>
      <div className="event-schedule">
        <label>
          How often
          <select
            value={often}
            onChange={(e) => answer({ repeat: e.target.value as Rhythm })}
          >
            {Object.entries(forWeek ? weekRhythms : rhythms).map(
              ([rhythm, name]) => (
                <option key={rhythm} value={rhythm}>
                  {name}
                </option>
              ),
            )}
          </select>
        </label>
      </div>
      {often !== 'once' && hasWeekday(goal) && (
        <WhichWeekday
          start={start}
          onPick={(day) => answer({ start: moveToWeekday(start, day, today) })}
        />
      )}
      <div className="event-schedule">
        <label>
          {repeat !== 'once' ? 'Starts' : forWeek ? 'Week' : 'Date'}
          {forWeek ? (
            <select
              value={start}
              onChange={(e) => answer({ start: e.target.value })}
            >
              {weekChoices(start, today).map(([monday, name]) => (
                <option key={monday} value={monday}>
                  {name}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="date"
              required
              value={typing ? (picked ?? start) : start}
              onKeyDown={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              onChange={(e) => answer({ start: e.target.value })}
            />
          )}
        </label>
        {children}
        {often !== 'once' && lastDay('Ends', 'Never')}
      </div>
    </div>
  )
}
