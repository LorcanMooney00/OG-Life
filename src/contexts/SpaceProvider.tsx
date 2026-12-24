import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabaseClient'
import { fetchTicks, importTicks } from '../lib/eventChecks'
import { outboxFor } from '../lib/sync'
import { askVersions, type Part, type Versions } from '../lib/versions'
import { readCache, writeCache } from '../lib/deviceCache'
import {
  SpaceContext,
  localPrefs,
  type Person,
  type Activity,
  type Invitation,
  type Preferences,
} from '../lib/space'
import { lookOf } from '../lib/notebooks'
import { rememberWriters } from '../lib/notes/writers'
import '../components/Space.css'

type Data = {
  partners: Person[]
  avatar?: string
  activity: Activity[]
  invites: Invitation[]
  ready: boolean
  online: boolean
  /** What the server called each list when it was loaded. */
  versions?: Versions
}
type Ticks = { ids: string[]; version?: string }
const initial: Data = {
  partners: [],
  activity: [],
  invites: [],
  ready: false,
  online: false,
}

function savedData(id: string): Data {
  const saved = readCache<Data & { entries?: unknown }>(id, 'space')
  // All notes and reminders were once kept in here.
  delete saved?.entries
  return saved ?? initial
}

async function loadPeople(client: SupabaseClient, id: string) {
  const [profile, links, invites] = await Promise.all([
    client.from('user_profiles').select('*'),
    client.from('partner_links').select('partner_id').eq('user_id', id),
    client.rpc('space_invitations'),
  ])
  if (profile.error || links.error) throw profile.error || links.error
  if (invites.error && !['PGRST202', '42883'].includes(invites.error.code))
    throw invites.error
  const partnerIds = new Set(links.data?.map((l) => l.partner_id))
  return {
    partners: profile
      .data!.filter((p) => partnerIds.has(p.id))
      .map((p) => ({
        id: p.id,
        name: p.username || p.email.split('@')[0],
        avatar: p.avatar_data,
      })),
    avatar: profile.data!.find((p) => p.id === id)?.avatar_data,
    invites: invites.data ?? [],
    online: !invites.error,
  }
}

async function loadActivity(client: SupabaseClient): Promise<Activity[]> {
  const { data, error } = await client
    .from('space_activity')
    .select('id,actor,action,subject,created_at')
    .order('created_at', { ascending: false })
    .order('id')
    .limit(30)
  if (error) throw error
  return data
}

export function SpaceProvider({
  user,
  children,
}: {
  user: User
  children: ReactNode
}) {
  const [data, setData] = useState(() => savedData(user.id))
  // The newest lists, for a refresh that started before they were on screen.
  const latest = useRef(data)
  const show = useCallback((changes: Partial<Data>) => {
    latest.current = { ...latest.current, ...changes }
    setData(latest.current)
  }, [])
  const [error, setError] = useState('')
  const [prefs, setPrefs] = useState(() => localPrefs(user.id))
  const latestPrefs = useRef(prefs)
  const seq = useRef(0)
  const id = user.id
  const me: Person = {
    id,
    name:
      user.user_metadata.username?.trim() || user.email?.split('@')[0] || 'You',
    avatar: data.avatar,
  }
  const customize = useCallback(
    (changes: Partial<Preferences>) => {
      const next = { ...latestPrefs.current, ...changes }
      try {
        localStorage.setItem('og:home:' + id, JSON.stringify(next))
      } catch {
        setError(
          'Couldn’t save that preference. This device’s storage is full.',
        )
        return false
      }
      latestPrefs.current = next
      setPrefs(next)
      return true
    },
    [id],
  )

  // Null until the shared table answers. Until then ticks stay in preferences.
  const [shared, setShared] = useState<Ticks | null>(() => {
    const saved = readCache<Ticks | string[]>(id, 'ticks')
    // Before versions, only the ids were kept.
    return Array.isArray(saved) ? { ids: saved } : saved
  })
  const ticks = useMemo(
    () => new Set(shared?.ids ?? Object.keys(prefs.checkedEvents ?? {})),
    [shared, prefs.checkedEvents],
  )
  const latestTicks = useRef(shared)
  useEffect(() => {
    latestTicks.current = shared
    if (shared) writeCache(id, 'ticks', shared)
  }, [id, shared])
  const refreshTicks = useCallback(
    async (version?: string) => {
      const outbox = outboxFor(id)
      if (!supabase || outbox.snapshot().pending) return
      const revision = outbox.revision()
      const local = Object.keys(latestPrefs.current.checkedEvents ?? {})
      if (version && version === latestTicks.current?.version && !local.length)
        return
      let rows = await fetchTicks(supabase)
      if (!rows) return
      if (local.length) {
        await importTicks(supabase, local)
        rows = (await fetchTicks(supabase)) ?? rows
        const left = { ...latestPrefs.current.checkedEvents }
        for (const key of local) delete left[key]
        customize({ checkedEvents: left })
      }
      // Ticked on this phone while the shared ones were on their way. The next
      // refresh shares them.
      const kept = Object.keys(latestPrefs.current.checkedEvents ?? {})
      // A tick made while this was loading is newer than these rows.
      if (revision === outbox.revision())
        setShared({ ids: [...new Set([...rows, ...kept])], version })
    },
    [id, customize],
  )
  function setTicked(ids: string[], title: string, ticked: boolean) {
    const checkedEvents = { ...latestPrefs.current.checkedEvents }
    // Made early, and still to be shared. It must not undo what is done now.
    const early = ids.some((key) => checkedEvents[key])
    for (const key of ids) {
      if (ticked && !shared) checkedEvents[key] = true
      else delete checkedEvents[key]
    }
    if (early || !shared) customize({ checkedEvents })
    if (!shared) return
    const rest = shared.ids.filter((key) => !ids.includes(key))
    setShared({ ids: ticked ? [...ids, ...rest] : rest })
    const rows = ids.map((key) => ({ id: key, title }))
    outboxFor(id).push({
      kind: 'tick',
      prev: ticked ? [] : rows,
      next: ticked ? rows : [],
    })
  }

  const refresh = useCallback(
    async (fresh = false) => {
      if (!supabase) return
      const client = supabase
      const request = ++seq.current
      let loadingTicks: Promise<void> | undefined
      try {
        const versions = await askVersions(client, fresh)
        // Saved ticks stay on screen if this fails, and the next refresh retries.
        loadingTicks = refreshTicks(versions?.ticks).catch((e) =>
          console.error('Could not load ticked events', e),
        )
        const had = latest.current
        const changed = (part: Part) =>
          !had.ready ||
          !versions?.[part] ||
          versions[part] !== had.versions?.[part]
        const people = changed('people') ? await loadPeople(client, id) : null
        const online = people?.online ?? had.online
        const activity =
          online && changed('activity')
            ? await loadActivity(client)
            : had.activity
        if (request === seq.current) {
          show({
            ...people,
            activity,
            ready: true,
            versions: versions ?? undefined,
          })
          writeCache(id, 'space', latest.current)
          setError('')
        }
      } catch {
        if (request === seq.current)
          setError('Couldn’t refresh your partner’s details.')
      }
      await loadingTicks
    },
    [id, refreshTicks, show],
  )
  const refreshActivity = useCallback(async () => {
    if (!supabase || !latest.current.online) return
    try {
      const activity = await loadActivity(supabase)
      const versions = { ...latest.current.versions, activity: undefined }
      show({ activity, versions })
    } catch {
      /* The next refresh brings it. */
    }
  }, [show])
  useEffect(() => {
    const first = window.setTimeout(() => void refresh())
    const visible = () => {
      if (!document.hidden) void refresh()
    }
    document.addEventListener('visibilitychange', visible)
    const timer = window.setInterval(visible, 90000)
    return () => {
      window.clearTimeout(first)
      document.removeEventListener('visibilitychange', visible)
      window.clearInterval(timer)
    }
  }, [refresh])
  useEffect(() => {
    document.documentElement.dataset.accent = prefs.accent
    return () => {
      delete document.documentElement.dataset.accent
    }
  }, [prefs.accent])
  useEffect(() => rememberWriters([me, ...data.partners]))
  const { hand, paper } = lookOf(prefs, me, data.partners)
  useEffect(() => {
    const page = document.documentElement.dataset
    page.hand = hand
    page.paper = paper
    return () => {
      delete page.hand
      delete page.paper
    }
  }, [hand, paper])
  return (
    <SpaceContext.Provider
      value={{
        ...data,
        me,
        error,
        refresh,
        refreshActivity,
        prefs,
        customize,
        ticks,
        ticksShared: shared !== null,
        setTicked,
      }}
    >
      {children}
    </SpaceContext.Provider>
  )
}
