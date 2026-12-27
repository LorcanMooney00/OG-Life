import type { SupabaseClient } from '@supabase/supabase-js'
import type { CalendarEvent, ShoppingItem } from '../types'
import { fetchTicks, importTicks } from './eventChecks'
import type { Goal } from './goals'
import { fetchGoals } from './goalsData'
import { isGuest } from './guest/guest'
import { listsOf } from './guest/lists'
import type { NoteRow, TornRow } from './notes/note'
import { fetchPeople, type People } from './people'
import type { Reminder } from './reminders'
import { fetchRemindersAndNotes } from './remindersData'
import { fetchShoppingItems } from './shopping/database'
import { supabase } from './supabaseClient'
import {
  fetchCalendarEventsForDashboard,
  fetchCalendarEventsForMonth,
} from './supabaseData'
import { askVersions, type Versions } from './versions'

/** Where the lists of one person come from. */
export type Source = {
  /** See `askVersions`. */
  versions: (fresh?: boolean) => Promise<Versions | null>
  people: () => Promise<People>
  ticks: () => Promise<string[] | null>
  importTicks: (ids: string[]) => Promise<void>
  dashboard: () => Promise<CalendarEvent[]>
  month: (year: number, month: number) => Promise<CalendarEvent[]>
  shopping: () => Promise<ShoppingItem[]>
  goals: () => Promise<Goal[]>
  remindersAndNotes: () => Promise<{
    reminders: Reminder[]
    notes: NoteRow[]
    torn: TornRow[]
  }>
}

const onServer = (client: SupabaseClient, userId: string): Source => ({
  versions: (fresh) => askVersions(client, fresh),
  people: () => fetchPeople(client, userId),
  ticks: () => fetchTicks(client),
  importTicks: (ids) => importTicks(client, ids),
  dashboard: () => fetchCalendarEventsForDashboard(client),
  month: (year, month) => fetchCalendarEventsForMonth(client, year, month),
  shopping: () => fetchShoppingItems(client),
  goals: () => fetchGoals(client),
  remindersAndNotes: () => fetchRemindersAndNotes(client),
})

/** The server has them, except those of a guest, which are only on this device. */
export const sourceFor = (userId: string): Source =>
  isGuest(userId) ? listsOf(userId) : onServer(supabase!, userId)
