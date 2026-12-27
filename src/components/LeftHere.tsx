import { useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { bringAlong, forgetGuest, leftHere } from '../lib/guest/bringAlong'
import { AuthLayout } from './AuthLayout'
import { EraseForGood } from './left/EraseForGood'
import { IsThisYours } from './left/IsThisYours'
import { OnItsWay } from './left/OnItsWay'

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
  const [names] = useState(leftHere)
  const [page, setPage] = useState<'ask' | 'erase' | 'bring' | 'planner'>(
    names.length ? 'ask' : 'planner',
  )
  // What finds no room on a full device stays here, and they are asked again another time.
  const open = () => setPage('planner')
  if (page === 'planner') return children
  return (
    <AuthLayout>
      {page === 'ask' ? (
        <IsThisYours
          names={names}
          bring={() => {
            bringAlong(user)
            setPage('bring')
          }}
          erase={() => setPage('erase')}
          wait={open}
        />
      ) : page === 'bring' ? (
        <OnItsWay userId={user.id} onArrived={open} />
      ) : (
        <EraseForGood
          erase={() => {
            forgetGuest()
            open()
          }}
          keep={() => setPage('ask')}
        />
      )}
    </AuthLayout>
  )
}
