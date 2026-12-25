import { server } from './address'
import { me } from './sample'
import { ask, call } from './tables'

// Takes the place of the server before the app starts, and is signed in already.

const week = 7 * 86_400
const session = {
  ...{ access_token: 'nobody.nobody.nobody', refresh_token: 'nobody' },
  ...{ token_type: 'bearer', expires_in: week },
  expires_at: Math.floor(Date.now() / 1000) + week,
  user: {
    ...{ id: me, aud: 'authenticated', role: 'authenticated' },
    ...{ email: 'robin@example.com', created_at: '2025-01-01T00:00:00Z' },
    ...{ user_metadata: { username: 'Robin' }, app_metadata: {} },
  },
}

// Whatever is left of the last time belongs to other things. The look stays.
const looks = 'og:home:' + me
const look = localStorage.getItem(looks)
const kept = ['og-life:appearance', 'og:book-animations'].map(
  (key) => [key, localStorage.getItem(key)] as const,
)
localStorage.clear()
for (const [key, value] of kept) if (value) localStorage.setItem(key, value)
localStorage.setItem(
  looks,
  look ??
    JSON.stringify({ onboarded: true, title: 'Board test', paper: 'lined' }),
)
localStorage.setItem('sb-stand-in-auth-token', JSON.stringify(session))

const answer = ([status, body]: [number, unknown]) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const real = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const { url, method } =
    input instanceof Request
      ? input
      : { url: String(input), method: init?.method ?? 'GET' }
  if (!url.startsWith(server)) return real(input, init)
  const { pathname, searchParams } = new URL(url)
  const name = pathname.split('/').pop()!
  if (pathname.startsWith('/auth/'))
    return answer([200, name === 'user' ? session.user : session])
  const body = init?.body ? JSON.parse(String(init.body)) : {}
  if (pathname.includes('/rpc/')) return answer(call(name, body))
  const [status, rows] = ask(method, name, searchParams, body)
  const one = new Headers(init?.headers).get('Accept')?.includes('pgrst.object')
  return answer([status, one && Array.isArray(rows) ? rows[0] : rows])
}
