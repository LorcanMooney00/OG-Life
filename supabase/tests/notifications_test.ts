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
      data: { url: string; view: string }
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
      const { url, view } = payloads[2].data
      check(
        url === '/app?screen=notes' && view === 'Reminders',
        'every version of the app finds the reminders',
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

Deno.test('Grouped alerts, wording and retries', async () => {
  const values = {
    OG_PUSH_WEBHOOK_SECRET: 'local-only',
    ONESIGNAL_APP_ID: 'demo',
    ONESIGNAL_REST_API_KEY: 'os_v2_test',
    APP_PUBLIC_URL: 'https://example.test',
  }
  const original = globalThis.fetch
  for (const [key, value] of Object.entries(values)) Deno.env.set(key, value)
  let sent: {
    headings: { en: string }
    contents: { en: string }
    include_aliases: { external_id: string[] }
    idempotency_key: string
    data: { url: string; view: string }
    web_url: string
    ttl?: number
  }
  let status = 200
  const send = async (data: object) => {
    const reply = await handlePush(
      new Request('https://example.test', {
        method: 'POST',
        headers: { 'x-og-push-secret': 'local-only' },
        body: JSON.stringify({ user_ids: ['a', 'b'], key: 'row-id', ...data }),
      }),
    )
    return {
      status: reply.status,
      says: sent.headings.en + ' / ' + sent.contents.en,
    }
  }
  const says = async (data: object, expected: string) => {
    const got = (await send(data)).says
    check(got === expected, `expected "${expected}", got "${got}"`)
  }
  try {
    globalThis.fetch = async (_input, init) => {
      sent = JSON.parse(String(init?.body))
      return Response.json({ id: 'accepted' }, { status })
    }
    await says(
      { type: 'shopping', names: ['Milk', 'Eggs', 'Bread'], count: 20 },
      '20 new shopping items / Milk, Eggs, Bread and 17 more',
    )
    await says(
      { type: 'shopping', names: ['Butter', 'Jam'], count: 2 },
      '2 new shopping items / Butter and Jam',
    )
    await says(
      { type: 'shopping', names: ['Olive oil'], count: 1 },
      'New shopping item / Olive oil',
    )
    await says(
      { type: 'event', names: ['Dentist', 'Party'], count: 2 },
      '2 new calendar events / Dentist and Party',
    )
    await says(
      {
        type: 'event',
        reminder_kind: '30min',
        title: 'Dinner',
        event_time: '19:00',
      },
      'Event starting soon / Dinner starts at 7 pm',
    )
    // The queue's own alerts.
    const dinner = { title: 'Dinner', date: '2027-01-09', time: '19:00' }
    const party = { title: 'Party', date: '2027-01-10', time: null }
    await says(
      {
        type: 'plans',
        by: 'Sam',
        items: [{ ...dinner, what: 'added', recurrence: 'weekly' }],
      },
      'Sam added a plan / Dinner on Sat 9 Jan at 7 pm, then weekly',
    )
    check(
      sent!.data.url === '/app?screen=calendar&date=2027-01-09',
      'opens the day of the plan',
    )
    await says(
      { type: 'plans', by: null, items: [{ ...party, what: 'moved' }] },
      'Your partner moved a plan / Party is now on Sun 10 Jan',
    )
    await says(
      {
        type: 'plans',
        by: 'Sam',
        count: 5,
        items: [
          { ...dinner, what: 'cancelled' },
          { ...party, what: 'added' },
        ],
      },
      'Sam changed the calendar / Dinner cancelled, Party added and 3 more',
    )
    // To-dos, for any day of a week. The database says which week it is now.
    const car = { title: 'Clean the car', date: '2026-12-21', for_week: true }
    const bike = { ...car, title: 'Fix the bike', date: '2026-12-28' }
    const toDos = {
      type: 'plans',
      by: 'Sam',
      to_dos: true,
      this_week: '2026-12-21',
      week_left: 9000,
    }
    await says(
      { ...toDos, items: [{ ...car, what: 'added' }] },
      'Sam added a to-do / Clean the car, any day this week',
    )
    check(
      sent!.web_url ===
        'https://example.test/app?screen=calendar&date=2026-12-21&view=Week' &&
        sent!.data.url === '/app?screen=calendar&date=2026-12-21' &&
        sent!.data.view === 'Week',
      'opens that week, with a link that older Android builds accept',
    )
    check(sent!.ttl === 9000, 'does not arrive once that week is over')
    // Whose it is, when it is new and theirs.
    const yours = { ...car, what: 'added', for_you: true }
    await says(
      { ...toDos, items: [yours] },
      'Sam added a to-do for you / Clean the car, any day this week',
    )
    await says(
      {
        ...toDos,
        to_dos: false,
        items: [{ ...dinner, ...yours, for_week: false }],
      },
      'Sam added a plan for you / Clean the car on Mon 21 Dec at 7 pm',
    )
    await says(
      { ...toDos, items: [{ ...yours, what: 'moved' }] },
      'Sam moved a to-do / Clean the car is now for any day this week',
    )
    const two = { ...toDos, what: 'added', count: 2 }
    await says(
      { ...two, items: [yours, { ...yours, title: 'Fix the bike' }] },
      'Sam added 2 to-dos for you / Clean the car and Fix the bike',
    )
    await says(
      { ...two, items: [yours, bike] },
      'Sam added 2 to-dos / Clean the car and Fix the bike',
    )
    await says(
      { ...two, count: 5, items: [yours, yours, yours] },
      'Sam added 5 to-dos / Clean the car, Clean the car, Clean the car and 2 more',
    )
    await says(
      { ...toDos, items: [{ ...bike, what: 'moved', recurrence: 'biweekly' }] },
      'Sam moved a to-do / Fix the bike is now for any day next week, then every two weeks',
    )
    await says(
      { ...toDos, items: [{ ...car, what: 'cancelled', date: '2027-01-04' }] },
      'Sam removed a to-do / Clean the car, any day in the week of 4 Jan',
    )
    await says(
      { ...toDos, items: [{ ...dinner, what: 'moved', for_week: false }] },
      'Sam moved a to-do / Dinner is now on Sat 9 Jan at 7 pm',
    )
    check(
      sent!.web_url.endsWith('?screen=calendar&date=2027-01-09') &&
        !sent!.data.view,
      'opens the day it was given',
    )
    await says(
      { ...toDos, to_dos: false, items: [{ ...car, what: 'moved' }] },
      'Sam moved a plan / Clean the car is now for any day this week',
    )
    await says(
      { ...toDos, what: 'added', count: 4, items: [car, bike] },
      'Sam added 4 to-dos / Clean the car, Fix the bike and 2 more',
    )
    check(!sent!.ttl, 'names no week, so it can arrive later')
    await says(
      { ...toDos, what: 'cancelled', count: 2, items: [car, bike] },
      'Sam removed 2 to-dos / Clean the car and Fix the bike',
    )
    await says(
      {
        ...toDos,
        to_dos: false,
        count: 2,
        items: [
          { ...car, what: 'cancelled' },
          { ...party, what: 'added' },
        ],
      },
      'Sam changed the calendar / Clean the car removed and Party added',
    )
    // Without being told, it names the week and not a day.
    await says(
      { type: 'plans', by: 'Sam', items: [{ ...car, what: 'added' }] },
      'Sam added a plan / Clean the car, any day in the week of 21 Dec',
    )
    await says(
      {
        type: 'tomorrow',
        date: '2027-01-09',
        count: 2,
        items: [
          { title: 'Mum’s birthday', is_anniversary: true },
          { ...dinner, time: '09:30:00' },
        ],
      },
      'Tomorrow: 2 plans / 🎂 Mum’s birthday and Dinner at 9:30 am',
    )
    await says(
      { type: 'soon', date: '2027-01-09', count: 1, items: [dinner] },
      'Starting soon / Dinner at 7 pm',
    )
    check(sent!.ttl === 1800, 'too late to be useful after half an hour')
    // Goals. The database leaves out what is private, and only counts it.
    const goals = {
      type: 'goals',
      when: 'tomorrow',
      date: '2027-01-12',
      count: 1,
      items: [{ title: 'Bins' }],
    }
    await says(goals, 'Tomorrow / Bins')
    check(
      sent!.data.url === '/app?screen=goals&date=2027-01-12' &&
        sent!.web_url === 'https://example.test' + sent!.data.url,
      'opens the page of the goal',
    )
    check(sent!.ttl === 14400, 'too late to be useful after four hours')
    await says({ ...goals, day_left: 9000 }, 'Tomorrow / Bins')
    check(sent!.ttl === 9000, 'does not say "Tomorrow" after midnight')
    await says({ ...goals, when: 'today' }, 'Today / Bins')
    await says({ ...goals, when: 'this_week' }, 'This week / Bins')
    await says({ ...goals, when: null }, 'Your goals / Bins')
    const run = { title: 'Run 10 km', aim: true }
    await says({ ...goals, items: [run] }, 'Tomorrow / Last day for Run 10 km')
    await says(
      { ...goals, count: 2, items: [{ title: 'last bits' }, run] },
      'Tomorrow: 2 goals / last bits and last day for Run 10 km',
    )
    check(
      sent!.data.url === '/app?screen=goals',
      'opens the book when there are several',
    )
    await says(
      { ...goals, when: null, date: null, count: 5, items: [run, run, run] },
      'Your goals / Last day for Run 10 km, last day for Run 10 km, last day for Run 10 km and 2 more',
    )
    await says({ ...goals, items: [] }, 'Tomorrow / Open OG Life to see it.')
    await says(
      { ...goals, count: 2, items: [] },
      'Tomorrow: 2 goals / Open OG Life to see them.',
    )
    await says({ ...goals, count: 2 }, 'Tomorrow: 2 goals / Bins and 1 more')
    await send({ ...goals, date: null })
    check(sent!.data.url === '/app?screen=goals', 'no link to a day it lacks')
    await says(
      { type: 'shopping', by: 'Sam', names: ['Milk'], count: 1 },
      'Sam added to the shopping list / Milk',
    )
    await says(
      { type: 'notes', by: 'Sam', count: 1 },
      'Sam left a note / Open OG Life to read it.',
    )
    await says(
      { type: 'reminder' },
      'Reminder due / Open OG Life to check your reminders.',
    )
    await says(
      { type: 'reminder', names: ['Call the vet\nAsk for Pat'], count: 1 },
      'Reminder due / Call the vet\nAsk for Pat',
    )
    await says(
      {
        type: 'reminder',
        names: ['Call the vet\nAsk for Pat', 'Buy milk\nand eggs'],
        count: 2,
      },
      '2 reminders due / Call the vet and Buy milk',
    )
    check(
      sent!.include_aliases.external_id.join() === 'a,b' &&
        sent!.idempotency_key === 'row-id',
      'one alert for both people, with the key of its queue row',
    )
    // The queue tries again after 502 and gives up after 400.
    status = 429
    check((await send({ type: 'reminder' })).status === 502, 'busy: try again')
    status = 403
    check((await send({ type: 'reminder' })).status === 400, 'refused: stop')
  } finally {
    globalThis.fetch = original
    for (const key of Object.keys(values)) Deno.env.delete(key)
  }
})
