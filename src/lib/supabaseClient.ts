import {
  createClient,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js'
import { linkForAnother } from './account/linkForAnother'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

// The client's own default name, spelled out so the session can be read below.
const storageKey = isSupabaseConfigured
  ? 'sb-' + new URL(url).hostname.split('.')[0] + '-auth-token'
  : ''

const RENEW_PAUSES = [5_000, 15_000, 30_000, 60_000]
let renewFailures = 0
let renewAfter = 0

const answer = (status: number, body: object) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

/**
 * Two things the client library would otherwise get wrong while the service is
 * busy or over a limit:
 *  - Any reply it doesn't expect to a session renewal signs the person out. Only
 *    a real refusal should, so the rest become "try later", and are spaced out.
 *  - With no current session it asks for data as a signed-out visitor, who sees
 *    empty lists rather than an error. Those must never replace the real ones.
 */
const steadyFetch: typeof fetch = async (input, init) => {
  const address = input instanceof Request ? input.url : String(input)
  if (address.includes('/rest/v1/')) {
    const sentAs = new Headers(init?.headers).get('Authorization')
    return !sentAs || sentAs === 'Bearer ' + anonKey
      ? answer(401, { code: 'PGRST303', message: 'Waiting to renew sign-in' })
      : fetch(input, init)
  }
  if (!address.includes('grant_type=refresh_token')) return fetch(input, init)
  const later = () => answer(503, { message: 'Waiting to renew sign-in' })
  if (Date.now() < renewAfter) return later()
  const reply = await fetch(input, init)
  if (reply.status < 500 && ![402, 408, 429].includes(reply.status)) {
    renewFailures = 0
    return reply
  }
  const asked = Number(reply.headers.get('Retry-After')) * 1000
  const pause = RENEW_PAUSES[Math.min(renewFailures++, RENEW_PAUSES.length - 1)]
  renewAfter =
    Date.now() +
    (asked ? Math.min(asked, 300_000) : pause * (0.8 + Math.random() * 0.4))
  return later()
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        storageKey,
        detectSessionInUrl: ({ hash }, said) =>
          !linkForAnother(hash, rememberedUser()) &&
          Boolean(said.access_token || said.error_description),
      },
      // A connection that hangs must not hold up everything behind it.
      db: { timeout: 15_000 },
      global: { fetch: steadyFetch },
    })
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
