import type { SupabaseClient } from '@supabase/supabase-js'
import { rowToNote, rowToTorn } from '../note'
import type { Note, NoteRow, Page, TornRow } from '../note'

type Reply<Row> = PromiseLike<{ data: Row[] | null; error: unknown }>

async function firstOf<Row>(reply: Reply<Row>): Promise<Row | undefined> {
  const { data, error } = await reply
  if (error) throw error
  return data?.[0]
}
const noteFrom = async (reply: Reply<NoteRow>): Promise<Note | undefined> => {
  const row = await firstOf(reply)
  return row && rowToNote(row)
}

const pagesIn = (client: SupabaseClient) => client.from('shared_entries')

/** The page as it is now, in the book or torn out, or null when it is nowhere. */
export async function findPage(
  client: SupabaseClient,
  id: string,
): Promise<Page | null> {
  const inBook = () => noteFrom(pagesIn(client).select('*').eq('id', id))
  const note = await inBook()
  if (note) return note
  const torn = await firstOf<TornRow>(
    client.from('torn_pages').select('*').eq('id', id),
  )
  if (torn) return rowToTorn(torn)
  // Someone can have put it back between the two looks.
  return (await inBook()) ?? null
}

export const addPage = (client: SupabaseClient, id: string, body: string) =>
  noteFrom(pagesIn(client).insert({ id, body }).select('*'))

/**
 * This and the next two change nothing if someone has written on the page since, and
 * then there is no page back.
 */
export const changePage = (
  client: SupabaseClient,
  { id, version }: Page,
  body: string,
) =>
  noteFrom(
    pagesIn(client)
      .update({ body })
      .eq('id', id)
      .eq('version', version)
      .select('*'),
  )

export const keepPageAtFront = (
  client: SupabaseClient,
  { id, version }: Page,
  front: boolean,
) =>
  noteFrom(
    pagesIn(client)
      .update({ front })
      .eq('id', id)
      .eq('version', version)
      .select('*'),
  )

export const tearPageOut = (client: SupabaseClient, { id, version }: Page) =>
  noteFrom(
    pagesIn(client).delete().eq('id', id).eq('version', version).select('*'),
  )

export async function putPageBack(client: SupabaseClient, page: string) {
  const { error } = await client.rpc('put_back', { page })
  if (error) throw error
}
