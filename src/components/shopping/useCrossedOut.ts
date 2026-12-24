import { useState, type RefObject } from 'react'
import { toGet } from '../../lib/shopping/list'
import type { ShoppingItem } from '../../types'
import { firstInView, isAbove } from './useKeepPlace'
import { CALM, useWhenCalm } from './useWhenCalm'

/** How long it takes the list to close up in motion.css. */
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
  const [known, setCrossed] = useState<Crossed>(new Map())
  const crossed = was === items ? known : standing(known, was, items)
  if (was !== items) {
    setWas(items)
    setCrossed(crossed)
  }

  useWhenCalm(
    crossed.size > 0 && !waiting,
    () => {
      const rows = [...page.current!.querySelectorAll<HTMLElement>('.thing')]
      const leaving = new Set(
        rows.filter((row) => crossed.get(row.dataset.id!) === false),
      )
      if (!leaving.size) return
      passFocusOn(rows, leaving)
      const inView = firstInView(page.current!, (row) => leaving.has(row))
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
    },
    CALM,
  )

  return crossed
}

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
