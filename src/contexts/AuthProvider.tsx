import { useCallback, useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { AuthContext } from '../lib/auth'
import { clearOtherCaches } from '../lib/deviceCache'
import { arrive } from '../lib/guest/bringAlong'
import {
  asUser,
  guestHere,
  hadAccount,
  rememberAccount,
  welcomeGuest,
  type Guest,
} from '../lib/guest/guest'
import {
  isSupabaseConfigured,
  rememberedUser,
  supabase,
} from '../lib/supabaseClient'
import { isOneSignalConfigured, linkOneSignalUser } from '../lib/onesignal'
import {
  clearWidgetSession,
  syncWidgetSessionFromSupabase,
} from '../lib/widgetBridge'

/** Nobody has to sign in before they need an account, unless there was one here. */
const guestInstead = () => guestHere() ?? (hadAccount() ? null : welcomeGuest())

/** A link from an email signs in by itself, a moment after the page has opened. */
const isSigningIn = () => location.hash.includes('access_token=')

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Open straight to a returning person's saved lists. Renewing their session
  // can take half a minute on a poor connection, and ends in SIGNED_OUT if it
  // is no longer valid.
  const [account, setAccount] = useState<User | null>(rememberedUser)
  const [guest, setGuest] = useState<Guest | null>(guestHere)
  const [loading, setLoading] = useState(
    isSupabaseConfigured && !account && (!guest || isSigningIn()),
  )

  useEffect(() => {
    if (!supabase) return

    function settle(user: User | null) {
      // Before their planner opens, so that what comes along is in it.
      if (user) arrive(user)
      const instead = user ? null : guestInstead()
      setAccount(user)
      setGuest((had) => (had?.id === instead?.id ? had : instead))
      setLoading(false)
    }
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        settle(session?.user ?? rememberedUser())
        if (session) void syncWidgetSessionFromSupabase()
      })
      .catch(() => settle(rememberedUser()))

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const remembered = event === 'SIGNED_OUT' ? null : rememberedUser()
      settle(session?.user ?? remembered)
      if (session) {
        void syncWidgetSessionFromSupabase()
      } else if (!remembered) {
        void clearWidgetSession()
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!account?.id) return
    rememberAccount(account.id)
    // What a guest has half-written is nowhere else, and can still come along.
    clearOtherCaches(account.id, guestHere()?.id ?? account.id)
    void syncWidgetSessionFromSupabase()
  }, [account?.id])

  useEffect(() => {
    if (!account?.id || !isOneSignalConfigured()) return
    void linkOneSignalUser(account.id).catch(() =>
      console.warn('Notifications could not connect. Retry in Account.'),
    )
  }, [account?.id])

  const stayGuest = useCallback(() => setGuest(welcomeGuest()), [])
  const value = useMemo(
    () => ({ user: account ?? (guest && asUser(guest)), loading, stayGuest }),
    [account, guest, loading, stayGuest],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
