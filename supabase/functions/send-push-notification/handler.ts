// OneSignal push for OG Life — targets partner by external_id (Supabase user id from OneSignal.login).
// Called from Postgres (pg_net). Requires header x-og-push-secret matching OG_PUSH_WEBHOOK_SECRET.

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-og-push-secret',
}

/** New keys use `Key …`; Legacy REST keys use HTTP Basic (API key + colon, base64). */
function oneSignalAuthHeader(restKey: string): string {
  const k = restKey.trim()
  if (k.startsWith('Basic ') || k.startsWith('Key ')) return k
  if (k.startsWith('os_v2_')) return `Key ${k}`
  return `Basic ${btoa(`${k}:`)}`
}

type Plan = {
  what?: 'added' | 'moved' | 'cancelled'
  title?: string
  date?: string
  time?: string | null
  recurrence?: string
  is_anniversary?: boolean
  /** For any day of the week that starts on `date`. */
  for_week?: boolean
  /** Given to the person who is being told. */
  for_you?: boolean
  /** A goal to reach by that day, and not one to do on it. */
  aim?: boolean
}

function short(name: string): string {
  return name.length > 40 ? name.slice(0, 39).trimEnd() + '…' : name
}

/** "Milk, eggs and bread", or "Milk, eggs, bread and 17 more". */
function listNames(names: string[], count: number): string {
  if (count > names.length)
    return names.join(', ') + ` and ${count - names.length} more`
  if (names.length < 2) return names.join('')
  return names.slice(0, -1).join(', ') + ' and ' + names.at(-1)
}

/** "7 pm" or "7:30 pm". Empty for an all-day plan. */
function formatClock(raw: unknown): string {
  const [, hour, minute] = /^(\d\d):(\d\d)/.exec(String(raw ?? '')) ?? []
  if (!hour) return ''
  return `${+hour % 12 || 12}${minute === '00' ? '' : ':' + minute} ${+hour < 12 ? 'am' : 'pm'}`
}

/** "Sat 9 Jan". */
function formatDay(raw: unknown): string {
  const day = new Date(String(raw).slice(0, 10) + 'T00:00:00Z')
  if (Number.isNaN(day.getTime())) return ''
  return day
    .toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    })
    .replace(',', '')
}

/**
 * "this week", "next week", or "in the week of 4 Jan". Both dates are Mondays.
 * Without the second it goes by the date, which is never wrong.
 */
function formatWeek(monday: unknown, thisWeek: unknown): string {
  const away =
    (Date.parse(String(monday)) - Date.parse(String(thisWeek))) / 604_800_000
  return (
    ['this week', 'next week'][away] ??
    'in the week of ' + formatDay(monday).replace('Mon ', '')
  )
}

/** Cake for birthdays, confetti for anything else marked as an anniversary. */
function planName({ title, is_anniversary }: Plan): string {
  const name = short(title || 'A plan')
  if (!is_anniversary) return name
  return `${/birthday|bday|b-day/i.test(name) ? '🎂' : '🎉'} ${name}`
}

/** "Dentist at 9 am", or just "Holiday" when it lasts all day. */
function planAtTime(plan: Plan): string {
  const time = formatClock(plan.time)
  return planName(plan) + (time && ` at ${time}`)
}

const goalDays: Record<string, string> = {
  today: 'Today',
  tomorrow: 'Tomorrow',
  this_week: 'This week',
}

/** "Bins", or "last day for Run 10 km" for something to reach by then. */
function goalName({ title, aim }: Plan, place: number): string {
  const name = short(title || 'A goal')
  return aim ? `${place ? 'last' : 'Last'} day for ${name}` : name
}

const repeats: Record<string, string> = {
  daily: 'then daily',
  weekly: 'then weekly',
  biweekly: 'then every two weeks',
  every4weeks: 'then every four weeks',
  monthly: 'then monthly',
  yearly: 'then yearly',
}

/** A plan is cancelled, but a to-do is only taken off the list. */
function did(what: string | undefined, toDo: boolean | undefined) {
  return toDo && what === 'cancelled' ? 'removed' : what
}

/** What a partner did to the calendar, in one heading and one line. */
function describePlans(
  who: string,
  plans: Plan[],
  count: number,
  what?: string,
  toDos?: boolean,
  thisWeek?: string,
) {
  const kind = toDos ? 'to-do' : 'plan'
  // Only what is new: "moved a plan for you" would mean something else.
  const yours =
    (what ?? plans[0]?.what) === 'added' &&
    plans.length === count &&
    plans.every((plan) => plan.for_you)
      ? ' for you'
      : ''
  if (count === 1) {
    const [plan] = plans
    const time = formatClock(plan.time)
    const moved = plan.what === 'moved'
    const when = plan.for_week
      ? `${moved ? ' is now for' : ','} any day ${formatWeek(plan.date, thisWeek)}`
      : `${moved ? ' is now' : ''} on ${formatDay(plan.date)}${time && ` at ${time}`}`
    const again = plan.what !== 'cancelled' && repeats[plan.recurrence ?? '']
    return {
      heading: `${who} ${did(plan.what, toDos)} a ${kind}${yours}`,
      content: planName(plan) + when + (again ? `, ${again}` : ''),
    }
  }
  if (what)
    return {
      heading: `${who} ${did(what, toDos)} ${count} ${kind}s${yours}`,
      content: listNames(plans.map(planName), count),
    }
  return {
    heading: `${who} changed the calendar`,
    content: listNames(
      plans.map((plan) => `${planName(plan)} ${did(plan.what, plan.for_week)}`),
      count,
    ),
  }
}

export async function handlePush(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const webhookSecret = Deno.env.get('OG_PUSH_WEBHOOK_SECRET') || ''
    if (
      !webhookSecret ||
      req.headers.get('x-og-push-secret') !== webhookSecret
    ) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const body = await req.json()
    const {
      type = 'event',
      event_id,
      shopping_id,
      user_id,
      user_ids,
      // The queue row's id. The same key on every attempt cannot arrive twice.
      key,
      names: rawNames,
      count = 1,
      // The queue's own alerts: who did it, and the plans concerned.
      by,
      what,
      items,
      // Whether they are all to-dos, the Monday of the couple's own week, and
      // the seconds left of it.
      to_dos: toDos,
      this_week: thisWeek,
      week_left: weekLeft,
      // Which day or week the goals are for, unless they differ, and the seconds
      // left of today.
      when,
      day_left: dayLeft = 14400,
      date,
      title: singleTitle,
      item_name,
      event_date,
      event_time,
      reminder,
      // Reminder variant — '30min' (default for legacy reminder=true),
      // 'day_before' for biweekly day-before, 'week_before' for yearly
      // week-before. Sent from the Postgres reminder fns.
      reminder_kind: reminderKind,
      // Marks anniversaries / birthdays so we can sprinkle an emoji and use
      // celebratory copy instead of the generic event template.
      is_anniversary: isAnniversaryRaw,
    } = body
    const isAnniversary = isAnniversaryRaw === true
    const recipients: string[] = (user_ids ?? [user_id])
      .filter(Boolean)
      .map(String)
    const names: string[] | undefined = Array.isArray(rawNames)
      ? rawNames.map((name) => short(String(name)))
      : undefined
    const plans: Plan[] = Array.isArray(items) ? items : []
    const several = !!names && count > 1
    const who = typeof by === 'string' && by.trim() ? short(by.trim()) : ''
    const title = singleTitle ?? names?.[0]

    if (!recipients.length && type !== 'health') {
      return new Response(JSON.stringify({ error: 'Missing user_id' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const appId = Deno.env.get('ONESIGNAL_APP_ID') || ''
    const restKey = Deno.env.get('ONESIGNAL_REST_API_KEY') || ''
    const siteBase = (Deno.env.get('APP_PUBLIC_URL') || '').replace(/\/$/, '')

    if (!appId || !restKey) {
      return new Response(
        JSON.stringify({
          error: 'Missing ONESIGNAL_APP_ID or ONESIGNAL_REST_API_KEY',
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    const authorization = oneSignalAuthHeader(restKey)
    // An authenticated, read-only probe. Never return message content or recipients.
    if (type === 'health') {
      const probe = await fetch(
        'https://api.onesignal.com/notifications?app_id=' +
          encodeURIComponent(appId) +
          '&limit=10&kind=1',
        {
          headers: { Authorization: authorization },
          signal: AbortSignal.timeout(10000),
        },
      )
      if (!probe.ok)
        return Response.json({ providerStatus: probe.status }, { status: 502 })
      const { notifications = [] } = await probe.json()
      const total = (key: string) =>
        notifications.reduce(
          (sum: number, row: Record<string, number>) =>
            sum + (Number(row[key]) || 0),
          0,
        )
      return Response.json({
        providerStatus: probe.status,
        recent: notifications.length,
        accepted: total('successful'),
        failed: total('failed'),
        confirmed: total('received'),
      })
    }

    let heading = 'OG Life'
    let content = 'New update'
    let path = '/app'
    let view = ''

    switch (type) {
      case 'reminder':
        // Says what it is only for people who chose that in Settings.
        heading = names && count > 1 ? `${count} reminders due` : 'Reminder due'
        // One alone has room for all its lines.
        content = names?.length
          ? listNames(
              count > 1 ? names.map((words) => words.split('\n')[0]) : names,
              count,
            )
          : 'Open OG Life to check your reminders.'
        // They were in Notes once. The app leads on to where they are now.
        path = '/app?screen=notes'
        view = 'Reminders'
        break
      case 'notes':
        heading = `${who || 'Your partner'} left ${count > 1 ? `${count} notes` : 'a note'}`
        content = 'Open OG Life to read it.'
        if (count > 1) content = 'Open OG Life to read them.'
        path = '/app?screen=notes'
        break
      case 'plans':
        ;({ heading, content } = describePlans(
          who || 'Your partner',
          plans,
          count,
          what,
          toDos,
          thisWeek,
        ))
        path = '/app?screen=calendar'
        if (
          (count === 1 || toDos) &&
          /^\d{4}-\d{2}-\d{2}$/.test(plans[0].date ?? '')
        ) {
          path += '&date=' + plans[0].date
          if (plans[0].for_week) view = 'Week'
        }
        break
      case 'soon':
      case 'tomorrow':
        heading =
          type === 'soon'
            ? 'Starting soon'
            : count > 1
              ? `Tomorrow: ${count} plans`
              : 'Tomorrow'
        content = listNames(plans.map(planAtTime), count)
        path = '/app?screen=calendar'
        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) path += '&date=' + date
        break
      case 'goals': {
        const day = goalDays[when]
        heading = day
          ? day + (count > 1 ? `: ${count} goals` : '')
          : 'Your goals'
        // One that is private has no name here, unless its writer chose to see it.
        content = plans.length
          ? listNames(plans.map(goalName), count)
          : `Open OG Life to see ${count > 1 ? 'them' : 'it'}.`
        path = '/app?screen=goals'
        if (count === 1 && /^\d{4}-\d{2}-\d{2}$/.test(date))
          path += '&date=' + date
        break
      }
      case 'test':
        heading = 'Notifications are working'
        content = 'This is your OG Life test notification.'
        break
      case 'shopping':
        heading = who
          ? `${who} added ${several ? `${count} items` : 'to the shopping list'}`
          : several
            ? `${count} new shopping items`
            : 'New shopping item'
        content =
          item_name ||
          (names?.length && listNames(names, count)) ||
          'Something was added to your list'
        path = '/app?screen=shopping'
        break
      case 'event': {
        // Determine reminder variant: explicit reminder_kind wins; otherwise
        // legacy reminder=true means 30-minute reminder; otherwise it's a
        // "new event added" notification.
        const kind: 'new' | '30min' | 'day_before' | 'week_before' =
          reminderKind === 'day_before' ||
          reminderKind === 'week_before' ||
          reminderKind === '30min'
            ? reminderKind
            : reminder === true
              ? '30min'
              : 'new'

        const safeTitle = typeof title === 'string' ? title : ''
        // Anniversary heuristic mirrors the client: cake for birthdays,
        // confetti for anything else flagged as an anniversary.
        const emoji = isAnniversary
          ? /birthday|bday|b-day/i.test(safeTitle)
            ? '🎂'
            : '🎉'
          : ''
        const titleWithEmoji = emoji ? `${emoji} ${safeTitle}` : safeTitle
        const timeStr = formatClock(event_time)

        if (kind === '30min') {
          heading = isAnniversary
            ? `${emoji} Starting soon`
            : 'Event starting soon'
          content = safeTitle
            ? `${titleWithEmoji} starts ${timeStr ? `at ${timeStr}` : 'soon'}`
            : 'A calendar event starts soon'
        } else if (kind === 'day_before') {
          heading = isAnniversary
            ? `${emoji} Tomorrow`
            : 'Tomorrow on your calendar'
          content = safeTitle
            ? `${titleWithEmoji}${timeStr ? ` · tomorrow at ${timeStr}` : ' · tomorrow'}`
            : 'You have an event tomorrow.'
        } else if (kind === 'week_before') {
          const dayStr = formatDay(event_date)
          heading = isAnniversary ? 'One week to go' : 'Coming up next week'
          content = safeTitle
            ? `${titleWithEmoji}${dayStr ? ` on ${dayStr}` : ' is next week'}`
            : 'You have an event coming up next week.'
        } else if (several) {
          heading = `${count} new calendar events`
          content = listNames(names, count)
        } else {
          // Brand-new event
          heading = isAnniversary
            ? `${emoji} New anniversary`
            : 'New calendar event'
          const dateStr = event_date ? formatDay(event_date) : ''
          content = safeTitle
            ? `${titleWithEmoji}${dateStr ? ` on ${dateStr}` : ''}${timeStr ? ` at ${timeStr}` : ''}`
            : 'New event on your calendar'
        }
        path = '/app?screen=calendar'
        if (/^\d{4}-\d{2}-\d{2}$/.test(event_date))
          path += '&date=' + event_date
        break
      }
      default:
        heading = 'OG Life'
        content = title || item_name || 'New update'
    }

    const openUrl = siteBase
      ? siteBase + path + (view && '&view=' + view)
      : undefined

    const oneSignalBody = {
      app_id: appId,
      target_channel: 'push',
      include_aliases: {
        external_id: recipients,
      },
      headings: { en: heading },
      contents: { en: content },
      data: {
        type,
        event_id: event_id ?? null,
        shopping_id: shopping_id ?? null,
        url: path,
        // On its own, because older Android builds refuse a longer link.
        view,
      },
      web_url: openUrl,
      // "Starts at 7 PM" is no use to a phone that comes back online tomorrow,
      // and "any day this week" is wrong on one that does so next week.
      ...(type === 'soon' ||
      (reminderKind ?? (reminder === true ? '30min' : '')) === '30min'
        ? { ttl: 1800 }
        : type === 'tomorrow' || type === 'goals'
          ? { ttl: Math.min(dayLeft, 14400) }
          : count === 1 && plans[0]?.for_week
            ? { ttl: weekLeft }
            : {}),
      idempotency_key: key ?? crypto.randomUUID(),
    }

    // Reuse the same key on a transient retry. HTTP 200 without a message
    // id means that OneSignal did not create a notification.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(
          'https://api.onesignal.com/notifications?c=push',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: authorization,
            },
            body: JSON.stringify(oneSignalBody),
            signal: AbortSignal.timeout(8000),
          },
        )
        if (response.status >= 500 && !attempt) continue
        if (!response.ok)
          return Response.json(
            {
              error: 'Provider rejected request',
              providerStatus: response.status,
            },
            // Busy or down is worth another try later. A refusal is not.
            {
              status:
                response.status === 429 || response.status >= 500 ? 502 : 400,
            },
          )
        const result = await response.json()
        if (!result.id)
          return Response.json(
            { error: 'No eligible push subscription' },
            { status: 422 },
          )
        return Response.json({ message: 'Accepted', id: result.id })
      } catch (error) {
        if (attempt) throw error
      }
    }
    return Response.json({ error: 'Provider unavailable' }, { status: 502 })
  } catch {
    return Response.json(
      { error: 'Notification service unavailable' },
      { status: 503 },
    )
  }
}
