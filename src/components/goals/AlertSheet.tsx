import { useState } from 'react'
import {
  alertAt,
  alertTime,
  canAlert,
  hasAlert,
  nextAlert,
  usualAlert,
} from '../../lib/goalAlert'
import type { Goal } from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { Sheet, SheetClose } from '../Design'
import { PenChoices } from '../PenChoices'
import { Bell } from './Bell'
import { DeviceAlerts } from './DeviceAlerts'
import { alertWords, datesOfMonth, weekdays } from './slipWords'
import '../../books/goals-alert.css'

const eveningOrDay = [
  [-1, 'The evening before'],
  [0, 'On the day'],
] as const

/** The slip that says when to send an alert for a goal, and who gets it. */
export function AlertSheet({
  goal,
  now,
  onChange,
  onClose,
}: {
  /** As it is now. Left out once somebody has erased it. */
  goal?: Goal
  now: Date
  /** The toast says `undo`. */
  onChange: (goal: Goal, undo?: string) => void
  onClose: () => void
}) {
  const { hasAccount, partners } = useSpace()
  const [first] = useState(() => ({
    goal: goal!,
    now,
    usual: usualAlert(goal!, now),
  }))
  const shown = goal ?? first.goal
  const { title, kind, shared } = shown

  // Nothing is kept of what was not picked here, as a partner may change it.
  const [picked, pick] = useState<number>()
  const [typed, setTyped] = useState<Record<string, string>>({})
  const forMonth = kind === 'month'
  const isLong = forMonth || kind === 'week'
  const choices: readonly (readonly [number, string])[] = forMonth
    ? datesOfMonth
    : isLong
      ? weekdays
      : eveningOrDay
  // What is suggested stays as it was, even if the goal changes a little.
  const suggested =
    kind === first.goal.kind ? first.usual : usualAlert(shown, first.now)
  const start = alertTime(shown.alert ?? suggested)
  const days = choices.find(([days]) => days === picked)?.[0] ?? start.days
  // Any day of a week or month goes with the same time. An evening and a day do not.
  const part = isLong ? 'any' : days < 0 ? 'evening' : 'day'
  const usual =
    isLong || days === start.days ? start.time : days < 0 ? '19:00' : '09:00'
  const time = typed[part] ?? usual

  /** The goal as it would be saved. */
  const next = { ...shown, alert: time ? alertAt({ days, time }) : null }
  const stop = !goal
    ? 'This is no longer here.'
    : !canAlert(goal) && 'It no longer has a date to send an alert for.'
  const comes = !stop && !!nextAlert(next, now)
  const names = partners.map(({ name }) => name).join(' and ')
  const finish = (alert: number | null, undo?: string) => {
    onChange({ ...shown, alert }, undo)
    onClose()
  }
  return (
    <Sheet
      title={'Alert for ' + title}
      onClose={onClose}
      unsaved={!!typed[part] && time !== usual}
    >
      <form
        className="form-stack event-form alert-form"
        data-kind={kind}
        onSubmit={(e) => {
          e.preventDefault()
          finish(next.alert)
        }}
      >
        <div className="event-header">
          <SheetClose>Cancel</SheetClose>
          <Bell set={comes} />
          <button className="primary" aria-label="Save alert" disabled={!!stop}>
            Save
          </button>
        </div>
        <h2>{title}</h2>
        {!forMonth && (
          <PenChoices
            legend="Which day"
            name="alert-day"
            choices={choices}
            picked={days}
            onPick={pick}
          />
        )}
        <div className="event-schedule">
          {forMonth && (
            <label>
              Day
              <select
                value={days}
                onChange={(e) => pick(Number(e.target.value))}
              >
                {choices.map(([day, name]) => (
                  <option key={day} value={day}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Time
            <input
              type="time"
              required
              value={time}
              onChange={(e) => setTyped({ ...typed, [part]: e.target.value })}
            />
          </label>
        </div>
        {stop ? (
          <p className="field-error" role="alert">
            {stop}
          </p>
        ) : (
          <>
            <div className="alert-news">
              {hasAccount && (
                <p role="status" data-none={!comes || undefined}>
                  {time ? alertWords(next, now) : 'Choose a time.'}
                </p>
              )}
              {names && (
                <p>
                  {shared
                    ? names +
                      (partners.length > 1 ? ' get it too.' : ' gets it too.')
                    : 'Only you get it. It won’t say what it is on your lock screen unless you choose that in Settings.'}
                </p>
              )}
              <DeviceAlerts />
            </div>
            {hasAlert(shown) && (
              <button
                type="button"
                className="secondary"
                onClick={() => finish(null, 'Alert turned off')}
              >
                Turn off
              </button>
            )}
          </>
        )}
      </form>
    </Sheet>
  )
}
