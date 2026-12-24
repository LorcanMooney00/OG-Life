import type { SupabaseClient } from '@supabase/supabase-js'

/** What an account gets until it chooses otherwise. Matches push_queue.sql
 * and goal_alerts.sql. */
export const alertDefaults = {
  soon: true,
  tomorrow: true,
  birthdays: true,
  plans: true,
  shopping: true,
  notes: true,
  reminders: true,
  reminder_text: false,
  goal_text: false,
  quiet_nights: true,
}
export type AlertSettings = typeof alertDefaults

/** Null until supabase/push_queue.sql has added the table. */
export async function loadAlertSettings(
  client: SupabaseClient,
): Promise<AlertSettings | null> {
  const { data, error } = await client
    .from('alert_settings')
    .select(Object.keys(alertDefaults).join())
    .maybeSingle<AlertSettings>()
  if (error?.code === 'PGRST205' || error?.code === '42P01') return null
  if (error) throw error
  return { ...alertDefaults, ...data }
}

/** Sends only the choice that changed, so another device's choices are kept. */
export async function saveAlertSetting(
  client: SupabaseClient,
  userId: string,
  key: keyof AlertSettings,
  value: boolean,
) {
  const { error } = await client
    .from('alert_settings')
    .upsert({ user_id: userId, [key]: value })
  if (error) throw error
}
