import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../AuthLayout'
import { PageHeading } from './PageHeading'

/** After a link that confirmed somebody else's account. See linkForAnother.ts. */
export function ConfirmedOnly({ email, me }: { email?: string; me?: string }) {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const place = pathname + search
  useEffect(() => {
    document.title = 'Email confirmed · OG Life'
    // The link can sign in, so it doesn't stay in the address.
    window.history.replaceState(window.history.state, '', place)
  }, [place])
  return (
    <AuthLayout>
      <PageHeading>Email confirmed</PageHeading>
      <p>
        {email ?? 'The new account'} is ready, on the device where it was made.
        Here you’re still signed in{me && ' as ' + me}.
      </p>
      <button
        className="primary"
        type="button"
        onClick={() => navigate('/app', { replace: true })}
      >
        Open my planner
      </button>
    </AuthLayout>
  )
}
