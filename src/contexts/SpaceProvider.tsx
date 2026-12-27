import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { User } from '@supabase/supabase-js'
import { isGuest } from '../lib/guest/guest'
import { sourceFor } from '../lib/source'
import { outboxFor } from '../lib/sync'
import { readCache, writeCache } from '../lib/deviceCache'
import {
  SpaceContext,
  localPrefs,
  type Person,
  type Preferences,
} from '../lib/space'
import { savedSpace, saveSpace, type SpaceData } from '../lib/spaceCache'
import { lookOf } from '../lib/notebooks'
import { rememberWriters } from '../lib/notes/saving/writers'
import '../components/Space.css'

type Ticks = { ids: string[]; version?: string }
const initial: SpaceData = {
  partners: [],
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
  const [data, setData] = useState(() => savedSpace(user.id) ?? initial)
  // The newest lists, for a refresh that started before they were on screen.
  const latest = useRef(data)
  const [error, setError] = useState('')
  const [prefs, setPrefs] = useState(() => localPrefs(user.id))
  const latestPrefs = useRef(prefs)
  const seq = useRef(0)
  const id = user.id
  const source = useMemo(() => sourceFor(id), [id])
  const me: Person = {
    id,
    name:
      user.user_metadata.username?.trim() || user.email?.split('@')[0] || 'You',
    avatar: data.avatar,
    stone: data.stone,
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
      if (outbox.snapshot().pending) return
      const revision = outbox.revision()
      const local = Object.keys(latestPrefs.current.checkedEvents ?? {})
      if (version && version === latestTicks.current?.version && !local.length)
        return
      let rows = await source.ticks()
      if (!rows) return
      if (local.length) {
        await source.importTicks(local)
        rows = (await source.ticks()) ?? rows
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
    [id, source, customize],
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
      const request = ++seq.current
      let loadingTicks: Promise<void> | undefined
      try {
        const versions = await source.versions(fresh)
        // Saved ticks stay on screen if this fails, and the next refresh retries.
        loadingTicks = refreshTicks(versions?.ticks).catch((e) =>
          console.error('Could not load ticked events', e),
        )
        const had = latest.current
        const changed =
          !had.ready ||
          !versions?.people ||
          versions.people !== had.versions?.people
        const people = changed ? await source.people() : null
        if (request === seq.current) {
          latest.current = {
            ...latest.current,
            ...people,
            ready: true,
            versions: versions ?? undefined,
          }
          setData(latest.current)
          saveSpace(id, latest.current)
          setError('')
        }
      } catch {
        if (request === seq.current)
          setError('Couldn’t refresh your partner’s details.')
      }
      await loadingTicks
    },
    [id, source, refreshTicks],
  )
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
  // Before anything is drawn, or the book would open on other paper for a moment.
  useLayoutEffect(() => {
    document.documentElement.dataset.accent = prefs.accent
    return () => {
      delete document.documentElement.dataset.accent
    }
  }, [prefs.accent])
  useEffect(() => rememberWriters([me, ...data.partners]))
  const { hand, paper } = lookOf(prefs, me, data.partners)
  // Before anything is measured as well, or that would ask for the letters of another hand,
  // and those of the board would come last of all.
  useInsertionEffect(() => {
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
        hasAccount: !isGuest(id),
        error,
        refresh,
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
