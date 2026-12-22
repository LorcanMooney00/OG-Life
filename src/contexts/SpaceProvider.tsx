import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabaseClient'
import { fetchTicks, importTicks } from '../lib/eventChecks'
import { createId } from '../lib/id'
import { outboxFor } from '../lib/sync'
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
}
const initial: Data = {
  partners: [],
  entries: [],
  activity: [],
  invites: [],
  ready: false,
  online: false,
}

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
  const [shared, setShared] = useState(() => readCache<string[]>(id, 'ticks'))
  const ticks = useMemo(
    () => new Set(shared ?? Object.keys(prefs.checkedEvents ?? {})),
    [shared, prefs.checkedEvents],
  )
  useEffect(() => {
    if (shared) writeCache(id, 'ticks', shared)
  }, [id, shared])
  const refreshTicks = useCallback(async () => {
    const outbox = outboxFor(id)
    if (!supabase || outbox.snapshot().pending) return
    const revision = outbox.revision()
    let rows = await fetchTicks(supabase)
    if (!rows) return
    const local = Object.keys(latestPrefs.current.checkedEvents ?? {})
    if (local.length) {
      await importTicks(supabase, local)
      rows = (await fetchTicks(supabase)) ?? rows
      const left = { ...latestPrefs.current.checkedEvents }
      for (const key of local) delete left[key]
      customize({ checkedEvents: left })
    }
    // A tick made while this was loading is newer than these rows.
    if (revision === outbox.revision()) setShared(rows)
  }, [id, customize])
  function setTicked(ids: string[], title: string, ticked: boolean) {
    if (!shared) {
      const checkedEvents = { ...latestPrefs.current.checkedEvents }
      for (const key of ids) {
        if (ticked) checkedEvents[key] = true
        else delete checkedEvents[key]
      }
      customize({ checkedEvents })
      return
    }
    const rest = shared.filter((key) => !ids.includes(key))
    setShared(ticked ? [...ids, ...rest] : rest)
    const rows = ids.map((key) => ({ id: key, title }))
    outboxFor(id).push({
      kind: 'tick',
      prev: ticked ? [] : rows,
      next: ticked ? rows : [],
    })
  }

  const refresh = useCallback(async () => {
    if (!supabase) return
    // Saved ticks stay on screen if this fails, and the next refresh retries.
    const loadingTicks = refreshTicks().catch((e) =>
      console.error('Could not load ticked events', e),
    )
    const request = ++seq.current
    try {
      const [profile, links, invites] = await Promise.all([
        supabase.from('user_profiles').select('*'),
        supabase.from('partner_links').select('partner_id').eq('user_id', id),
        supabase.rpc('space_invitations'),
      ])
      if (profile.error || links.error) throw profile.error || links.error
      if (invites.error && !['PGRST202', '42883'].includes(invites.error.code))
        throw invites.error
      const online = !invites.error
      const partnerIds = new Set(links.data?.map((l) => l.partner_id))
      const partners = profile
        .data!.filter((p) => partnerIds.has(p.id))
        .map((p) => ({
          id: p.id,
          name: p.username || p.email.split('@')[0],
          avatar: p.avatar_data,
        }))
      const avatar = profile.data!.find((p) => p.id === id)?.avatar_data
      let entries: Entry[] = [],
        activity: Activity[] = []
      if (online) {
        const [notes, log] = await Promise.all([
          supabase
            .from('shared_entries')
            .select('*')
            .order('created_at', { ascending: false }),
          supabase
            .from('space_activity')
            .select('id,actor,action,subject,created_at')
            .order('created_at', { ascending: false })
            .limit(30),
        ])
        if (notes.error || log.error) throw notes.error || log.error
        entries = notes.data!
        activity = log.data!
      } else entries = JSON.parse(localStorage.getItem(offlineKey) ?? '[]')
      if (request === seq.current) {
        const next = {
          partners,
          avatar,
          entries,
          activity,
          invites: invites.data ?? [],
          online,
          ready: true,
        }
        setData(next)
        writeCache(id, 'space', next)
        setError('')
      }
    } catch {
      if (request === seq.current)
        setError('Couldn’t refresh your notes and partner details.')
    }
    await loadingTicks
  }, [id, offlineKey, refreshTicks])
  useEffect(() => {
    const first = window.setTimeout(refresh, 0)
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
    setData((prev) => ({ ...prev, entries }))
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
    const table = supabase.from('shared_entries')
    const result = await (
      entryId
        ? table.update({ body, due_at, done }).eq('id', entryId)
        : table.insert({ body, due_at })
    )
      .select('id')
      .single()
    if (result.error) throw new Error('Could not save. Refresh and try again.')
    await refresh()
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
    await refresh()
  }
  return (
    <SpaceContext.Provider
      value={{
        ...data,
        me,
        error,
        refresh,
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
