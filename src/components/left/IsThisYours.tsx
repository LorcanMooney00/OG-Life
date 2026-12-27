import { useEffect } from 'react'
import { inShort } from '../../lib/guest/inShort'
import { PageHeading } from '../account/PageHeading'

export function IsThisYours({
  names,
  bring,
  erase,
  wait,
}: {
  names: string[]
  bring: () => void
  erase: () => void
  wait: () => void
}) {
  useEffect(() => {
    document.title = 'Is this yours? · OG Life'
  }, [])
  return (
    <>
      <PageHeading>Is this yours?</PageHeading>
      <p>
        {inShort(names)} {names.length > 1 ? 'were' : 'was'} written on this
        device without an account.
      </p>
      <div className="form-stack">
        <button className="primary" type="button" onClick={bring}>
          Bring it along
        </button>
        <button className="danger" type="button" onClick={erase}>
          Erase it
        </button>
      </div>
      <div className="auth-switch">
        Not sure?{' '}
        <button className="text-action" type="button" onClick={wait}>
          Ask me later
        </button>
      </div>
    </>
  )
}
