import type { SupabaseClient } from '@supabase/supabase-js'
import type { NoteRow, TornRow } from './notes/note'
import type { Reminder } from './reminders'
import { addRows, changedFields, everyRow, removeRows } from './supabaseData'

/** Reminders and the pages of the Notes book share a table. */
const TABLE = 'shared_entries'
export type Row = NoteRow & { due_at: string | null; done: boolean }

export const reminderOf = ({ id, body, due_at, done }: Row): Reminder => ({
  id,
  title: body,
  due: new Date(due_at!).toISOString(),
  done,
})

/** The table for these comes with supabase/notes_book.sql. */
async function fetchTornPages(client: SupabaseClient): Promise<TornRow[]> {
  try {
    return await everyRow<TornRow>((from, to) =>
      client
        .from('torn_pages')
        .select('*')
        .order('torn_at', { ascending: false })
        .order('id')
        .range(from, to),
    )
  } catch (error) {
    if (['PGRST205', '42P01'].includes((error as { code: string }).code))
      return []
    throw error
  }
}

/** Only what has a time is a reminder. The rest is for the Notes book. */
export async function fetchRemindersAndNotes(client: SupabaseClient) {
  const [rows, torn] = await Promise.all([
    everyRow<Row>((from, to) =>
      client.from(TABLE).select('*').order('id').range(from, to),
    ),
    fetchTornPages(client),
  ])
  const reminders: Reminder[] = []
  const notes: NoteRow[] = []
  for (const row of rows)
    if (row.due_at) reminders.push(reminderOf(row))
    else notes.push(row)
  return { reminders, notes, torn }
}

/** Sends only what this person changed. */
export async function persistReminders(
  client: SupabaseClient,
  prev: Reminder[],
  next: Reminder[],
) {
  const before = new Map(prev.map((reminder) => [reminder.id, reminder]))
  const kept = new Set(next.map(({ id }) => id))
  await removeRows(
    client,
    TABLE,
    [...before.keys()].filter((id) => !kept.has(id)),
  )
  await addRows(
    client,
    TABLE,
    next
      .filter(({ id }) => !before.has(id))
      .map(({ id, title, due }) => ({ id, body: title, due_at: due })),
  )
  const answers = ({ title, due, done }: Reminder) => ({
    body: title,
    due_at: due,
    done,
  })
  for (const reminder of next) {
    // Nothing is ticked from the start, so one that comes back with Undo is
    // ticked afterwards.
    const was = before.get(reminder.id) ?? { ...reminder, done: false }
    const changes = changedFields(answers(was), answers(reminder))
    if (!Object.keys(changes).length) continue
    // Someone else may have ticked it meanwhile, and what is ticked gives no
    // alert at its new time.
    if (changes.due_at) changes.done = reminder.done
    const { error } = await client
      .from(TABLE)
      .update(changes)
      .eq('id', reminder.id)
    if (error) throw error
  }
}
