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

/** "Milk, eggs and bread", or "Milk, eggs, bread and 17 more". */
function listNames(names: string[], count: number): string {
  const short = names.map((name) =>
    name.length > 40 ? name.slice(0, 39).trimEnd() + '…' : name,
  )
  if (count > short.length)
    return short.join(', ') + ` and ${count - short.length} more`
  if (short.length < 2) return short.join('')
  return short.slice(0, -1).join(', ') + ' and ' + short.at(-1)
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
      names,
      count = 1,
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
    const several = Array.isArray(names) && count > 1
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

    switch (type) {
      case 'reminder':
        heading = 'Reminder due'
        content = 'Open OG Life to check your reminders.'
        break
      case 'test':
        heading = 'Notifications are working'
        content = 'This is your OG Life test notification.'
        break
      case 'shopping':
        heading = several ? `${count} new shopping items` : 'New shopping item'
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
        const formatClock = (raw: unknown): string => {
          if (!raw || typeof raw !== 'string') return ''
          try {
            return new Date(`2000-01-01T${raw}`).toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
              hour12: true,
            })
          } catch {
            return raw
          }
        }
        const formatDay = (raw: unknown): string => {
          if (!raw) return ''
          try {
            return new Date(String(raw)).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })
          } catch {
            return ''
          }
        }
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
          heading = isAnniversary
            ? `${emoji} One week to go`
            : 'Coming up next week'
          content = safeTitle
            ? `${titleWithEmoji}${dayStr ? ` · ${dayStr}` : ' · next week'}`
            : 'You have an event coming up next week.'
        } else if (several) {
          heading = `${count} new calendar events`
          content = listNames(names, count)
        } else {
          // Brand-new event
          heading = isAnniversary
            ? `${emoji} New anniversary`
            : 'New calendar event'
          const dateStr = event_date
            ? new Date(String(event_date)).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })
            : ''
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

    const openUrl = siteBase ? `${siteBase}${path}` : undefined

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
      },
      web_url: openUrl,
      // "Starts at 7 PM" is no use to a phone that comes back online tomorrow.
      ...((reminderKind ?? (reminder === true ? '30min' : '')) === '30min'
        ? { ttl: 1800 }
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
