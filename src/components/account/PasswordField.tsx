import { useState } from 'react'
import { Icon } from '../Design'

/** A password to sign in with, or a new one if there is nothing to forget yet. */
export function PasswordField({
  value,
  busy,
  onChange,
  onForgot,
}: {
  value: string
  busy: boolean
  onChange: (password: string) => void
  onForgot?: () => void
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <div className="label-line">
        <label htmlFor="password">Password</label>
        {onForgot && (
          <button
            className="text-action"
            type="button"
            disabled={busy}
            onClick={onForgot}
          >
            Forgot password?
          </button>
        )}
      </div>
      <div className="input-wrap">
        <input
          id="password"
          type={visible ? 'text' : 'password'}
          autoComplete={onForgot ? 'current-password' : 'new-password'}
          placeholder={
            onForgot ? 'Enter your password' : 'At least 6 characters'
          }
          minLength={onForgot ? undefined : 6}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          className="visibility"
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible(!visible)}
        >
          <Icon name={visible ? 'hidden' : 'eye'} size={18} />
        </button>
      </div>
    </div>
  )
}
