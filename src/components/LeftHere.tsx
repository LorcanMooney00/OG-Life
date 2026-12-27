import { useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { bringAlong, forgetGuest, leftHere } from '../lib/guest/bringAlong'
import { inShort } from '../lib/guest/inShort'
import { PageHeading } from './account/PageHeading'
import { AuthLayout } from './AuthLayout'

/**
 * Before the planner of an account opens: whether to bring along what was written here
 * without one. It only asks when that can be somebody else's. See `arrive`.
 */
export function LeftHere({
  user,
  children,
}: {
  user: User
  children: ReactNode
}) {
  const [names, setNames] = useState(leftHere)
  // What finds no room on a full device stays here, and they are asked again another time.
  const goOn = () => setNames([])
  return names.length ? (
    <Question
      names={names}
      bring={() => {
        bringAlong(user)
        goOn()
      }}
      erase={() => {
        forgetGuest()
        goOn()
      }}
      wait={goOn}
    />
  ) : (
    children
  )
}

function Question({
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
    <AuthLayout>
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
          Erase it for good
        </button>
      </div>
      <div className="auth-switch">
        Not sure?{' '}
        <button className="text-action" type="button" onClick={wait}>
          Ask me later
        </button>
      </div>
    </AuthLayout>
  )
}
