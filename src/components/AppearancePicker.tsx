import { useState } from 'react'
import { getAppearance, setAppearance } from '../lib/appearance'
import { Icon } from './Design'

export function AppearancePicker() {
  const [mode, setMode] = useState(getAppearance)
  return (
    <section className="panel settings-card">
      <h2>Appearance</h2>
      <p>
        {mode === 'system'
          ? 'Follow the light or dark setting on this device.'
          : 'Applies to this device.'}
      </p>
      <div role="group" aria-label="Appearance" className="appearance-picker">
        {(['system', 'light', 'dark'] as const).map((option) => (
          <button
            key={option}
            data-option={option}
            aria-pressed={option === mode}
            onClick={() => {
              setAppearance(option)
              setMode(option)
            }}
          >
            <span className="theme-sample" aria-hidden="true">
              <i />
              <i />
            </span>
            <span>
              {option === mode && <Icon name="check" size={14} />}
              {option}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
