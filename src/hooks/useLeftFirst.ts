import { useEffect, useEffectEvent, useState } from 'react'

/** The newest ticks can arrive a moment after the page has opened. */
const OPENING_MS = 3_000
/** Coming back after this long is opening it again. */
const AWAY_MS = 300_000
/** Room for all there usually is, with what is done still there to see. */
const ROOM = 8

/**
 * What is left to do comes before what is done, as things stood when the page
 * opened. After that a tick moves nothing, and anything new goes at the end.
 * Another `page` opens it afresh.
 */
export function useLeftFirst<T>(
  list: T[],
  page: string,
  idOf: (item: T) => string,
  isDone: (item: T) => boolean,
) {
  const [opened, setOpened] = useState<{
    page: string
    /** What there was, and whether it was done. */
    done: Map<string, boolean>
  } | null>(null)
  const settled = opened?.page === page ? opened.done : null
  const opening = !settled
  const settle = useEffectEvent(() =>
    setOpened({
      page,
      done: new Map(list.map((item) => [idOf(item), isDone(item)])),
    }),
  )
  useEffect(() => {
    if (!opening) return
    const timer = window.setTimeout(settle, OPENING_MS)
    // However soon something is pressed, it must not move away. This is just
    // before the click, which gets lost if the page is drawn again during it.
    const pressed = ['pointerup', 'keydown']
    for (const type of pressed) document.addEventListener(type, settle, true)
    return () => {
      window.clearTimeout(timer)
      for (const type of pressed)
        document.removeEventListener(type, settle, true)
    }
  }, [opening])
  useEffect(() => {
    let hiddenAt = 0
    const look = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (Date.now() - hiddenAt > AWAY_MS) setOpened(null)
    }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])

  const isNew = (item: T) => !!settled && !settled.has(idOf(item))
  const place = (item: T) =>
    isNew(item) ? 2 : Number(settled?.get(idOf(item)) ?? isDone(item))
  const shown = [...list]
    .sort((a, b) => place(a) - place(b))
    .filter((item, i) => isNew(item) || i < ROOM)
  return {
    shown,
    isNew,
    /** How many are left to do that there was no room for. */
    more: list.filter((item) => !shown.includes(item) && !isDone(item)).length,
  }
}
