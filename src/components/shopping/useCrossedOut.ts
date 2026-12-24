import { useEffect, useEffectEvent, useState, type RefObject } from 'react'
import { toGet } from '../../lib/shopping/list'
import type { ShoppingItem } from '../../types'
import { topOf } from './useKeepPlace'

/** How long the page is left alone before the list closes up. */
const CALM = 3_000
/** How long that takes in motion.css. */
const CLOSE = 320

/** Each word that is crossed out where it stands, and whether it is leaving. */
export type Crossed = ReadonlyMap<string, boolean>

/** What was on the list until now. Taken off it, a thing has no place there. */
function standing(
  crossed: Crossed,
  was: ShoppingItem[],
  items: ShoppingItem[],
) {
  const listed = new Set(toGet(was).map(({ id }) => id))
  return new Map(
    items
      .filter(
        ({ id, purchased, sortOrder }) =>
          purchased && sortOrder > 0 && (listed.has(id) || crossed.has(id)),
      )
      .map(({ id }) => [id, crossed.get(id) ?? false]),
  )
}

/**
 * Words that are crossed out while the page is open, by either of you. They stay
 * where they stand until nobody has touched the page for a moment, and then the
 * list closes up over all of them together. So no row moves under a thumb, and a
 * mistake is seen, and undone, where it was made.
 */
export function useCrossedOut(
  items: ShoppingItem[],
  page: RefObject<HTMLElement | null>,
  /** Holds something on the page where it is. */
  keep: (el: Element) => void,
  /** A slip lies on the page. The list waits until it has gone. */
  waiting: boolean,
): Crossed {
  const [was, setWas] = useState(items)
  const [crossed, setCrossed] = useState<Crossed>(new Map())
  if (was !== items) {
    setWas(items)
    setCrossed(standing(crossed, was, items))
  }

  const closeUp = useEffectEvent(() => {
    const rows = [...page.current!.querySelectorAll<HTMLElement>('.thing')]
    const leaving = new Set(
      rows.filter((row) => crossed.get(row.dataset.id!) === false),
    )
    if (!leaving.size) return
    passFocusOn(rows, leaving)
    const top = topOf(page.current!.closest('.app-scroll')!)
    // More than half of it is above what can be seen, and so nobody sees it go.
    const isAbove = (row: Element) => {
      const { top: from, bottom } = row.getBoundingClientRect()
      return (from + bottom) / 2 < top
    }
    const inView = [
      ...rows.filter((row) => !leaving.has(row)),
      ...page.current!.querySelectorAll('.bought-today, .shopping-again > *'),
    ].find((el) => !isAbove(el))
    if (inView) keep(inView)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const gone = new Set(
      [...leaving].filter((row) => still || isAbove(row)).map(idOf),
    )
    const closing = new Set([...leaving].map(idOf))
    setCrossed((now) => {
      const next = [...now].filter(([id]) => !gone.has(id))
      return new Map(next.map(([id, on]) => [id, on || closing.has(id)]))
    })
    window.setTimeout(
      () => setCrossed((now) => new Map([...now].filter(([, on]) => !on))),
      CLOSE,
    )
  })

  const any = crossed.size > 0
  useEffect(() => {
    if (!any || waiting) return
    let last = performance.now()
    let held = false
    const touched = (e: Event) => {
      last = performance.now()
      if ('touches' in e) held = (e as TouchEvent).touches.length > 0
    }
    const look = () => {
      const rest = held ? CALM : last + CALM - performance.now()
      if (rest <= 0) {
        closeUp()
        last = performance.now()
      }
      timer = window.setTimeout(look, rest > 0 ? rest : CALM)
    }
    let timer = window.setTimeout(look, CALM)
    const always = { capture: true, passive: true }
    for (const kind of touches) document.addEventListener(kind, touched, always)
    return () => {
      window.clearTimeout(timer)
      for (const kind of touches)
        document.removeEventListener(kind, touched, always)
    }
  }, [any, waiting])

  return crossed
}

const touches = [
  'touchstart',
  'touchmove',
  'touchend',
  'touchcancel',
  'pointerdown',
  'pointermove',
  'pointerup',
  'keydown',
  'wheel',
  'scroll',
]

const idOf = (row: HTMLElement) => row.dataset.id!

/** If the row with the focus goes, the next one that stays gets it. */
function passFocusOn(rows: HTMLElement[], leaving: ReadonlySet<Element>) {
  const at = rows.findIndex((row) => row.contains(document.activeElement))
  if (at < 0 || !leaving.has(rows[at])) return
  const stays = (row: Element) => !leaving.has(row)
  const next = rows.slice(at).find(stays) ?? rows.slice(0, at).findLast(stays)
  const word =
    next?.querySelector<HTMLElement>('.thing-word') ??
    document.querySelector<HTMLElement>('.shopping-count')
  word?.focus({ preventScroll: true })
}
