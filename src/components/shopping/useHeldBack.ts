import { useMemo, useState, type RefObject } from 'react'
import { asShown, holdBack, type Held } from '../../lib/shopping/heldBack'
import type { ShoppingItem } from '../../types'
import { firstInView } from './useKeepPlace'
import { useWhenCalm } from './useWhenCalm'

/**
 * The list as the page shows it. What the other person changes is let onto the
 * page once nobody has touched that for a moment, or once the thing is tapped.
 */
export function useHeldBack(
  items: ShoppingItem[],
  /** They were just read from the server, so what is new was not done here. */
  fromServer: boolean,
  page: RefObject<HTMLElement | null>,
  /** Holds something on the page where it is. */
  keep: (el: Element) => void,
  /** A slip lies on the page. */
  waiting: boolean,
) {
  const [was, setWas] = useState(items)
  const [known, setHeld] = useState<Held>(new Map())
  const held = was === items ? known : holdBack(known, was, items, fromServer)
  if (was !== items) {
    setWas(items)
    setHeld(held)
  }
  useWhenCalm(held.size > 0 && !waiting, () => {
    // At the top of the page, what is new can simply be seen to come.
    const isScrolled = page.current!.closest('.app-scroll')!.scrollTop > 0
    // Not by a row that goes or moves now, or the page would go with it.
    const isLeaving = (el: HTMLElement) => held.has(el.dataset.id ?? '')
    const inView = isScrolled && firstInView(page.current!, isLeaving)
    if (inView) keep(inView)
    setHeld(new Map())
  })
  const shown = useMemo(() => asShown(items, held), [items, held])
  const letIn = (id: string) =>
    setHeld((held) => new Map([...held].filter(([other]) => other !== id)))
  return { shown, letIn }
}
