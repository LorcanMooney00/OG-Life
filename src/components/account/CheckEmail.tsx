import { useEffect, useEffectEvent } from 'react'
import { isWrongPassword } from '../../lib/account/answers'
import { keepTrying } from '../../lib/account/keepTrying'
import { signIn } from '../../lib/auth'

/**
 * Between making an account and using it: the link in our email has to be opened. That can
 * be anywhere, also on another device, and no word of it comes here. So this tries to sign
 * in until it works, and then `LoginPage` goes on.
 */
export function CheckEmail({
  email,
  password,
  onWrongPassword,
}: {
  email: string
  /** Only ever in memory. */
  password: string
  onWrongPassword: () => void
}) {
  const attempt = useEffectEvent(async () => {
    const { error } = await signIn(email, password)
    if (error && isWrongPassword(error.message)) onWrongPassword()
  })
  useEffect(() => keepTrying(() => attempt()), [])
  return (
    <p>
      Open the link we sent to <b>{email}</b>, then come back here. You’ll be
      signed in right away.
    </p>
  )
}
