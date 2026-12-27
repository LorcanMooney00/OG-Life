import { useState } from 'react'
import { inPlainWords } from '../../lib/account/answers'
import { sendLinkAgain } from '../../lib/auth'

/** What can be done about the link that confirms an account, if it doesn't come or work. */
export function AboutLink({
  email,
  place,
  onOther,
}: {
  email: string
  /** Where the link leads to. */
  place: string
  onOther: () => void
}) {
  const [told, setTold] = useState('')
  const [busy, setBusy] = useState(false)
  async function sendAgain() {
    if (busy) return
    setBusy(true)
    setTold('Sending…')
    const { error } = await sendLinkAgain(email, place)
    setTold(
      error
        ? inPlainWords(error.message)
        : 'We sent a new one. It may be in your spam folder.',
    )
    setBusy(false)
  }
  return (
    <>
      <div role="status">{told && <p className="notice">{told}</p>}</div>
      <div className="auth-switch">
        Need a new link?{' '}
        <button
          className="text-action"
          type="button"
          onClick={() => void sendAgain()}
        >
          Send one
        </button>
      </div>
      <div className="auth-switch">
        Wrong address?{' '}
        <button className="text-action" type="button" onClick={onOther}>
          Use another one
        </button>
      </div>
    </>
  )
}
