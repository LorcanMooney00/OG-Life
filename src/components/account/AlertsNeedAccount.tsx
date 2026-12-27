import type { MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { toAccount } from '../../lib/account/goingOn'

/** What is being written goes with the page, so it is saved if it can be. */
function saveForm({ currentTarget }: MouseEvent) {
  const form = currentTarget.closest('form')
  if (form?.checkValidity()) form.requestSubmit()
}

/** Says to a guest why nothing will ring, as the server sends the alerts. */
export function AlertsNeedAccount() {
  return (
    <>
      Alerts need an account.{' '}
      <Link className="ink-link" {...toAccount('alerts')} onClick={saveForm}>
        Create one
      </Link>
    </>
  )
}
