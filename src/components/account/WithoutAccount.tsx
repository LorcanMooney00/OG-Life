import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'

/** The way on for a guest, and for somebody who has signed out and doesn't want to sign in. */
export function WithoutAccount() {
  const { stayGuest } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="auth-switch">
      <button
        className="text-action"
        type="button"
        onClick={() => {
          stayGuest()
          navigate('/app', { replace: true })
        }}
      >
        Go on without an account
      </button>
    </div>
  )
}
