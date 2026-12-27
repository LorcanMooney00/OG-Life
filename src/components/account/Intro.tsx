import type { Reason } from '../../lib/account/goingOn'
import { useAuth } from '../../lib/auth'
import { WhyAccount } from './WhyAccount'

/** What the page about accounts says above its form. */
export function Intro({
  page,
  why,
  linkFailed,
  unconfirmed,
}: {
  page: 'login' | 'signup' | 'reset'
  why?: Reason
  linkFailed: boolean
  unconfirmed?: string
}) {
  const isWithout = !!useAuth().user
  if (page === 'reset')
    return <p>Enter your email and we’ll send you a reset link.</p>
  if (page === 'signup')
    return isWithout ? (
      <WhyAccount why={why} />
    ) : (
      <p>Create a shared planner for you and your partner.</p>
    )
  if (linkFailed)
    return (
      <p>
        That link has expired or was already used. Your email may be confirmed,
        so try signing in.
      </p>
    )
  if (unconfirmed)
    return (
      <p>
        We sent a link to <b>{unconfirmed}</b>. Once you’ve opened it, sign in
        here.
      </p>
    )
  return <p>Sign in to your shared planner.</p>
}
