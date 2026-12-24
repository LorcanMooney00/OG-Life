import { useLayoutEffect, useRef, type MouseEvent, type RefObject } from 'react'
import { ONE_PRESS } from '../../lib/onePress'

/**
 * When something comes in from someone else, the rows below make room for it. A tap
 * just after that was meant for what stood there before, so it is not taken.
 */
export function useStillRows(
  list: RefObject<HTMLElement | null>,
  /** What is looked for. Rows that move because of that were meant to. */
  find?: string | null,
) {
  const last = useRef(find)
  /** Where everything stands that can be pressed, and since when. */
  const places = useRef<Map<Element, { top: number; since: number }>>(undefined)
  useLayoutEffect(() => {
    const before = last.current === find ? places.current : undefined
    const since = before ? performance.now() : -Infinity
    last.current = find
    const rows = list.current!.querySelectorAll<HTMLElement>('a, button')
    places.current = new Map(
      [...rows].map((row) => {
        const was = before?.get(row)
        const top = row.offsetTop
        return [row, was?.top === top ? was : { top, since }]
      }),
    )
  })
  return (tap: MouseEvent) => {
    const row = (tap.target as Element).closest('a, button')
    const since = (row && places.current!.get(row)?.since) ?? -Infinity
    // The keyboard presses what has the focus, wherever that is.
    if (!tap.detail || performance.now() - since > ONE_PRESS) return
    tap.preventDefault()
    tap.stopPropagation()
  }
}
