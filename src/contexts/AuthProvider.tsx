import { useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { AuthContext } from '../lib/auth'
import { clearOtherCaches } from '../lib/deviceCache'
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Open straight to a returning person's saved lists. Renewing their session
  // can take half a minute on a poor connection, and ends in SIGNED_OUT if it
  // is no longer valid.
  const [user, setUser] = useState<User | null>(rememberedUser)
  const [loading, setLoading] = useState(isSupabaseConfigured && !user)

  useEffect(() => {
    if (!supabase) return

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        setUser(session?.user ?? rememberedUser())
        if (session) void syncWidgetSessionFromSupabase()
      })
      .catch(() => setUser(rememberedUser()))
      .finally(() => setLoading(false))

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const remembered = event === 'SIGNED_OUT' ? null : rememberedUser()
      setUser(session?.user ?? remembered)
      setLoading(false)
      if (session) {
        void syncWidgetSessionFromSupabase()
      } else if (!remembered) {
        void clearWidgetSession()
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user?.id) return
    clearOtherCaches(user.id)
    void syncWidgetSessionFromSupabase()
  }, [user?.id])

  useEffect(() => {
    if (!user?.id || !isOneSignalConfigured()) return
    void linkOneSignalUser(user.id).catch(() =>
      console.warn('Notifications could not connect. Retry in Account.'),
    )
  }, [user?.id])

  const value = useMemo(() => ({ user, loading }), [user, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
