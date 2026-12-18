import { handlePush } from '../functions/send-push-notification/handler.ts'

function check(condition: unknown, failure: string) {
  if (!condition) throw new Error(failure)
}
Deno.test(
  'Push routing, authentication, diagnostics and error handling',
  async () => {
    const values = {
      OG_PUSH_WEBHOOK_SECRET: 'local-only',
      ONESIGNAL_APP_ID: 'demo',
      ONESIGNAL_REST_API_KEY: 'os_v2_test',
      APP_PUBLIC_URL: 'https://example.test',
    }
    const original = globalThis.fetch
    const previous = Object.keys(values).map(
      (key) => [key, Deno.env.get(key)] as const,
    )
    for (const [key, value] of Object.entries(values)) Deno.env.set(key, value)
    const send = (data: object, secret = 'local-only') =>
      handlePush(
        new Request('https://example.test', {
          method: 'POST',
          headers: { 'x-og-push-secret': secret },
          body: JSON.stringify(data),
        }),
      )
    const payloads: {
      data: { url: string }
      web_url: string
      include_aliases: { external_id: string[] }
      idempotency_key: string
    }[] = []
    let status = 200
    let id = 'accepted'
    try {
      globalThis.fetch = async (input, init) => {
        if (!init?.body && String(input).includes('notifications?app_id='))
          return Response.json({
            notifications: [
              { successful: 2, failed: 1, received: 1, contents: 'private' },
            ],
          })
        payloads.push(JSON.parse(String(init?.body)))
        return Response.json({ id }, { status })
      }
      check(
        (await send({ type: 'health' }, 'bad')).status === 401,
        'secret required',
      )
      check((await send({ type: 'shopping' })).status === 400, 'user required')
      check(payloads.length === 0, 'no unauthorised sends')
      const health = await (await send({ type: 'health' })).json()
      check(
        health.confirmed === 1 && !JSON.stringify(health).includes('private'),
        'diagnostics expose only totals',
      )
      const user_id = 'self'
      check(
        (await send({ type: 'event', user_id, event_date: '2026-12-19' })).ok,
        'calendar',
      )
      check(
        payloads[0].web_url ===
          'https://example.test/app?screen=calendar&date=2026-12-19',
        'correct day link',
      )
      await send({ type: 'shopping', user_id })
      check(
        payloads[1].data.url === '/app?screen=shopping',
        'shopping deep link',
      )
      await send({ type: 'reminder', user_id, title: 'private' })
      check(
        !JSON.stringify(payloads[2]).includes('private'),
        'no reminder text',
      )
      check(
        payloads.every(
          (item) => item.include_aliases.external_id.join(',') === user_id,
        ),
        'one recipient',
      )
      id = ''
      check(
        (await send({ type: 'test', user_id })).status === 422,
        'empty id is not success',
      )
      status = 503
      check(
        (await send({ type: 'test', user_id })).status === 502,
        'provider error',
      )
      check(
        payloads.length === 6 &&
          payloads[4].idempotency_key === payloads[5].idempotency_key,
        'retry is idempotent',
      )
    } finally {
      globalThis.fetch = original
      for (const [key, value] of previous)
        if (value === undefined) Deno.env.delete(key)
        else Deno.env.set(key, value)
    }
  },
)
