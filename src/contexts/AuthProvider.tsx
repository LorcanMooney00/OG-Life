import { useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { AuthContext } from '../lib/auth'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'
import { isOneSignalConfigured, linkOneSignalUser } from '../lib/onesignal'
import {
  clearWidgetSession,
  syncWidgetSessionFromSupabase,
} from '../lib/widgetBridge'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!supabase) return

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
      if (session) void syncWidgetSessionFromSupabase()
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setLoading(false)
      if (session) {
        void syncWidgetSessionFromSupabase()
      } else {
        void clearWidgetSession()
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user?.id) return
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
