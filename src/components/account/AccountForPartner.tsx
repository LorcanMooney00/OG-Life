import { Link } from 'react-router-dom'
import { toAccount } from '../../lib/account/goingOn'
import { isForgetful } from '../../lib/guest/forgetful'
import { guestHere } from '../../lib/guest/guest'

/** For a guest, where somebody with an account has their partner. */
export function AccountForPartner() {
  const { to, state } = toAccount('partner')
  const signIn = { ...state, create: false }
  const unconfirmed = guestHere()?.email
  return (
    <>
      <p>
        {unconfirmed ? (
          <>
            We sent a link to <b>{unconfirmed}</b>. Once you’ve opened it, sign
            in to add your partner.
          </>
        ) : (
          'You and your partner each need an account to plan together.'
        )}{' '}
        What you write here comes along.
      </p>
      <p>
        Until then it’s only on this device
        {isForgetful() &&
          ', and this browser clears it after a week without a visit'}
        .
      </p>
      <Link className="primary" to={to} state={unconfirmed ? signIn : state}>
        {unconfirmed ? 'Sign in' : 'Create account'}
      </Link>
      {!unconfirmed && (
        <Link className="text-action" to={to} state={signIn}>
          Sign in
        </Link>
      )}
    </>
  )
}
