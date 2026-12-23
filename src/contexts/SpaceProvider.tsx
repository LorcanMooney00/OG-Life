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
import { createId } from '../lib/id'
import { outboxFor } from '../lib/sync'
import { everyRow } from '../lib/supabaseData'
import { askVersions, type Part, type Versions } from '../lib/versions'
import { readCache, writeCache } from '../lib/deviceCache'
import {
  SpaceContext,
  localPrefs,
  type Person,
  type Activity,
  type Entry,
  type Invitation,
  type Preferences,
} from '../lib/space'
import { lookOf } from '../lib/notebooks'
import '../components/Space.css'

type Data = {
  partners: Person[]
  avatar?: string
  entries: Entry[]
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
  entries: [],
  activity: [],
  invites: [],
  ready: false,
  online: false,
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

const loadNotes = (client: SupabaseClient) =>
  everyRow<Entry>((from, to) =>
    client
      .from('shared_entries')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to),
  )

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

/** Our own database rules explain themselves in plain words. */
const saveProblem = ({ code, message }: { code: string; message: string }) =>
  code === 'P0001' ? message : 'Could not save. Refresh and try again.'

export function SpaceProvider({
  user,
  children,
}: {
  user: User
  children: ReactNode
}) {
  const [data, setData] = useState<Data>(
    () => readCache<Data>(user.id, 'space') ?? initial,
  )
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
  const offlineKey = 'og:local-notes:' + id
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
        const [entries, activity] = online
          ? await Promise.all([
              changed('notes') ? loadNotes(client) : had.entries,
              changed('activity') ? loadActivity(client) : had.activity,
            ])
          : [JSON.parse(localStorage.getItem(offlineKey) ?? '[]'), []]
        if (request === seq.current) {
          show({
            ...people,
            entries,
            activity,
            ready: true,
            versions: versions ?? undefined,
          })
          writeCache(id, 'space', latest.current)
          setError('')
        }
      } catch {
        if (request === seq.current)
          setError('Couldn’t refresh your notes and partner details.')
      }
      await loadingTicks
    },
    [id, offlineKey, refreshTicks, show],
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
  function local(entries: Entry[]) {
    localStorage.setItem(offlineKey, JSON.stringify(entries))
    show({ entries })
  }
  // If a reply is lost, saving again must find the first copy, not add another.
  const unsure = useRef<{ note: string; id: string } | null>(null)
  async function addEntry(
    client: SupabaseClient,
    body: string,
    due_at: string | null,
  ) {
    const note = JSON.stringify([body, due_at])
    if (unsure.current?.note !== note) unsure.current = { note, id: createId() }
    const add = (row: Partial<Entry>) =>
      client.from('shared_entries').insert(row)
    let { error } = await add({
      id: unsure.current.id,
      body,
      due_at,
    })
    // Until supabase/usage_limits.sql has been run, only the server picks ids.
    if (error?.code === '42501') ({ error } = await add({ body, due_at }))
    if (error && error.code !== '23505') throw new Error(saveProblem(error))
    unsure.current = null
  }
  async function saveEntry(draft: Partial<Entry>) {
    if (!data.ready || !supabase)
      throw new Error('Your space is still loading.')
    const { id: entryId, body, due_at, done } = draft
    if (!data.online) {
      if (entryId)
        local(
          data.entries.map((row) =>
            row.id === entryId ? { ...row, ...draft } : row,
          ),
        )
      else
        local([
          {
            id: createId(),
            body: body!,
            due_at: due_at ?? null,
            created_by: id,
            done: false,
            created_at: new Date().toISOString(),
          },
          ...data.entries,
        ])
      return
    }
    if (entryId) {
      const before = data.entries.find((row) => row.id === entryId)
      const time = (value?: string | null) => value && Date.parse(value)
      const changes = {
        ...(body !== undefined && body !== before?.body && { body }),
        ...(due_at !== undefined &&
          time(due_at) !== time(before?.due_at) && { due_at }),
        ...(done !== undefined && done !== before?.done && { done }),
      }
      if (!Object.keys(changes).length) return
      const { error } = await supabase
        .from('shared_entries')
        .update(changes)
        .eq('id', entryId)
        .select('id')
        .single()
      if (error) throw new Error(saveProblem(error))
    } else await addEntry(supabase, body!, due_at ?? null)
    await refresh(true)
  }
  async function removeEntry(entryId: string) {
    if (!data.online) {
      local(data.entries.filter((row) => row.id !== entryId))
      return
    }
    const result = await supabase!
      .from('shared_entries')
      .delete()
      .eq('id', entryId)
      .select('id')
      .single()
    if (result.error) throw new Error('Could not delete this item.')
    await refresh(true)
  }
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
        saveEntry,
        removeEntry,
      }}
    >
      {children}
    </SpaceContext.Provider>
  )
}
