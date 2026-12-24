import { useEffect, useRef, useState } from 'react'
import {
  loadAlertSettings,
  saveAlertSetting,
  type AlertSettings,
} from '../lib/alertSettings'
import { supabase } from '../lib/supabaseClient'

const groups: [string, [keyof AlertSettings, string, string][]][] = [
  [
    'Your plans',
    [
      ['soon', 'Starting soon', 'Half an hour before anything with a time'],
      ['tomorrow', 'Tomorrow', 'One summary at 7 pm, if anything is on'],
      ['birthdays', 'Birthdays and yearly plans', 'A week before'],
    ],
  ],
  [
    'From your partner',
    [
      ['plans', 'Calendar', 'When they add, move or cancel a plan'],
      ['shopping', 'Shopping', 'When they add to the list'],
      ['notes', 'Notes', 'When they leave a note'],
      [
        'quiet_nights',
        'Quiet at night',
        'Hold these from 10 pm to 8 am, unless a plan before noon changes',
      ],
    ],
  ],
  [
    'Reminders',
    [
      ['reminders', 'Reminder due', 'At the time you set'],
      [
        'reminder_text',
        'Show what it says',
        'Anyone who sees your lock screen can read it',
      ],
    ],
  ],
  [
    'Goals that are just yours',
    [
      [
        'goal_text',
        'Show what they say',
        'Anyone who sees your lock screen can read it',
      ],
    ],
  ],
]

export function AlertChoices({ userId }: { userId: string }) {
  const [settings, setSettings] = useState<AlertSettings | null>(null)
  const [failed, setFailed] = useState<'load' | 'save' | null>(null)
  const [attempt, retry] = useState(0)
  // What the server is known to hold, to go back to if a save fails.
  const saved = useRef<AlertSettings | null>(null)
  const saving = useRef(Promise.resolve())

  useEffect(() => {
    if (!supabase) return
    let current = true
    loadAlertSettings(supabase).then(
      (loaded) => {
        if (!current) return
        saved.current = loaded
        setSettings(loaded)
        setFailed(null)
      },
      () => current && setFailed('load'),
    )
    return () => {
      current = false
    }
  }, [userId, attempt])

  function choose(key: keyof AlertSettings, value: boolean) {
    const client = supabase
    if (!client) return
    setFailed(null)
    setSettings((now) => now && { ...now, [key]: value })
    // One at a time, so the last tap is the one that is kept.
    saving.current = saving.current.then(async () => {
      try {
        await saveAlertSetting(client, userId, key, value)
        if (saved.current) saved.current = { ...saved.current, [key]: value }
      } catch {
        const before = saved.current
        setSettings((now) => now && before && { ...now, [key]: before[key] })
        setFailed('save')
      }
    })
  }

  if (failed === 'load')
    return (
      <>
        <p role="alert">Couldn’t load your alert choices.</p>
        <button className="secondary" onClick={() => retry((n) => n + 1)}>
          Try again
        </button>
      </>
    )
  if (!settings) return null
  return (
    <>
      {groups.map(([title, choices]) => (
        <fieldset className="alert-choices" key={title}>
          <legend>{title}</legend>
          {choices.map(([key, label, hint]) => (
            <label className="toggle-row" key={key}>
              <span>
                {label}
                <small>{hint}</small>
              </span>
              <input
                type="checkbox"
                checked={settings[key]}
                disabled={key === 'reminder_text' && !settings.reminders}
                onChange={(e) => choose(key, e.target.checked)}
              />
            </label>
          ))}
        </fieldset>
      ))}
      <p>These choices apply to every device you use.</p>
      {failed === 'save' && (
        <p className="notice error" role="alert">
          That choice wasn’t saved. Check your connection and try again.
        </p>
      )}
    </>
  )
}
