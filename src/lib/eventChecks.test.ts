import { expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { persistTicks } from './eventChecks'

/** A server that answers everything that is added like this. */
const answering = (error: { code: string } | null) => {
  const upsert = vi.fn(() => Promise.resolve({ error }))
  return { upsert, client: { from: () => ({ upsert }) } as never }
}
const save = (client: SupabaseClient) =>
  persistTicks(
    client,
    [],
    [
      { id: 'dentist', title: 'Dentist' },
      { id: 'bins:2026-06-12', title: 'Bins' },
    ],
  )

it('says for which day a plan was ticked, if it comes round', async () => {
  const { client, upsert } = answering(null)
  await save(client)
  expect(upsert).toHaveBeenCalledExactlyOnceWith(
    [
      { event_id: 'dentist', occurrence: '' },
      { event_id: 'bins', occurrence: '2026-06-12' },
    ],
    { onConflict: 'event_id,occurrence', ignoreDuplicates: true },
  )
})

// The first is a missing plan. The second is what the server says first, as nobody may
// tick a plan that they can't see.
it.each(['23503', '42501'])('lets go of a tick after %s', async (code) => {
  await expect(save(answering({ code }).client)).resolves.toBeUndefined()
})

it('reports anything else', async () => {
  const { client } = answering({ code: '57014' })
  await expect(save(client)).rejects.toEqual({ code: '57014' })
})
