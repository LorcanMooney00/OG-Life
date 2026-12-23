import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = 'public-key'
const renewals = (sent: ReturnType<typeof vi.fn>) =>
  sent.mock.calls.filter(([url]) => String(url).includes('refresh_token'))

async function connect(sent: ReturnType<typeof vi.fn>) {
  vi.resetModules()
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', KEY)
  vi.stubGlobal('fetch', sent)
  return (await import('./supabaseClient')).supabase!
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('the connection', () => {
  it('never asks for lists as a signed-out visitor', async () => {
    const sent = vi.fn(async () => new Response('[]'))
    const client = await connect(sent)
    const { data, error } = await client.from('shopping_items').select('*')
    expect(sent).not.toHaveBeenCalled()
    expect(data).toBeNull()
    expect(error?.code).toBe('PGRST303')
  })

  it.each([402, 429, 500])(
    'keeps someone signed in when renewing meets a %d',
    async (status) => {
      const sent = vi.fn(async () => new Response('{}', { status }))
      const client = await connect(sent)
      const result = client.auth.refreshSession({ refresh_token: 'r' })
      await vi.advanceTimersByTimeAsync(5 * 60_000)
      const { error } = await result
      // The library signs a person out for anything except this error.
      expect(error?.name).toBe('AuthRetryableFetchError')
      expect(renewals(sent).length).toBeLessThan(6)
    },
  )

  it('still signs someone out when their session is refused', async () => {
    const sent = vi.fn(
      async () =>
        new Response('{"error_code":"refresh_token_not_found"}', {
          status: 400,
        }),
    )
    const client = await connect(sent)
    const { error } = await client.auth.refreshSession({ refresh_token: 'r' })
    expect(error?.name).toBe('AuthApiError')
  })
})
