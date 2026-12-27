import { createOutbox, outboxKey, type Outbox } from './outbox'
import { persistTicks } from './eventChecks'
import { persistGoals } from './goalsData'
import { isGuest } from './guest/guest'
import { heldFor } from './guest/held'
import { pagesFor } from './notes/saving/pages'
import { savePage } from './notes/saving/save'
import { persistReminders } from './remindersData'
import { supabase } from './supabaseClient'
import { persistShoppingChange } from './shopping/database'
import { persistCalendarChange } from './supabaseData'

const outboxes = new Map<string, Outbox>()

/** One queue per account. It outlives the screen that made the change. */
export function outboxFor(userId: string): Outbox {
  if (isGuest(userId)) return heldFor(userId)
  const existing = outboxes.get(userId)
  if (existing) return existing
  const prefix = outboxKey(userId)
  const outbox = createOutbox({
    prefix,
    store: localStorage,
    async send(change) {
      const client = supabase
      if (!client) throw new Error('Not connected')
      // Row access follows the session. Never replay under another account.
      const { data } = await client.auth.getSession()
      if (data.session?.user.id !== userId) throw new Error('Signed out')
      if (change.kind === 'calendar')
        await persistCalendarChange(client, userId, change.prev, change.next)
      else if (change.kind === 'tick')
        await persistTicks(client, change.prev, change.next)
      else if (change.kind === 'goals')
        await persistGoals(client, change.prev, change.next)
      else if (change.kind === 'reminders')
        await persistReminders(client, change.prev, change.next)
      else if (change.kind === 'note')
        await savePage(client, pagesFor(userId), change.page.id)
      else await persistShoppingChange(client, userId, change.prev, change.next)
    },
    exclusive: (task) =>
      navigator.locks ? navigator.locks.request(prefix, task) : task(),
  })
  outboxes.set(userId, outbox)
  const sendWaiting = () => {
    if (outbox.snapshot().pending) void outbox.flush(true)
  }
  window.addEventListener('online', sendWaiting)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sendWaiting()
  })
  // A renewed session can send what an expired one could not. The library must
  // finish announcing it first.
  supabase?.auth.onAuthStateChange((_event, session) => {
    if (session?.user.id === userId) window.setTimeout(sendWaiting)
  })
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key.startsWith(prefix)) outbox.sync()
  })
  outbox.sync()
  if (outbox.snapshot().pending) void outbox.flush()
  return outbox
}
