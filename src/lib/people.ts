import type { SupabaseClient } from '@supabase/supabase-js'
import type { SpaceData } from './spaceCache'

export type People = Pick<
  SpaceData,
  'partners' | 'avatar' | 'stone' | 'invites' | 'online'
>

/** Who shares this space, and who is asked to. */
export async function fetchPeople(
  client: SupabaseClient,
  id: string,
): Promise<People> {
  const [profile, links, invites] = await Promise.all([
    client.from('user_profiles').select('*'),
    client.from('partner_links').select('partner_id').eq('user_id', id),
    client.rpc('space_invitations'),
  ])
  if (profile.error || links.error) throw profile.error || links.error
  if (invites.error && !['PGRST202', '42883'].includes(invites.error.code))
    throw invites.error
  const partnerIds = new Set(links.data?.map((l) => l.partner_id))
  const mine = profile.data!.find((p) => p.id === id)
  return {
    partners: profile
      .data!.filter((p) => partnerIds.has(p.id))
      .map((p) => ({
        id: p.id,
        name: p.username || p.email.split('@')[0],
        avatar: p.avatar_data,
        stone: p.stone,
      })),
    avatar: mine?.avatar_data,
    stone: mine?.stone,
    invites: invites.data ?? [],
    online: !invites.error,
  }
}
