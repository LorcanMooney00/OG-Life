import {
  createClient,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

// The client's own default name, spelled out so the session can be read below.
const storageKey = isSupabaseConfigured
  ? 'sb-' + new URL(url).hostname.split('.')[0] + '-auth-token'
  : ''

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anonKey, { auth: { storageKey } })
  : null

/**
 * An expired token can't be renewed offline, so the client reports no session
 * even though the person never signed out. The client removes this record when
 * a session really ends, so it is safe to keep showing their saved lists.
 */
export function rememberedUser(): User | null {
  try {
    const user = JSON.parse(localStorage.getItem(storageKey) ?? 'null')?.user
    return typeof user?.id === 'string' ? user : null
  } catch {
    return null
  }
}
