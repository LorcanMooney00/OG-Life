import { useEffect, useRef } from 'react'
import { animateBooks } from '../../lib/bookAnimation'
import { dragByMouse } from './dragByMouse'

/** The left of the board, the middle or the right of it. */
export type Side = 'left' | 'middle' | 'right'

const middleOf = (el: HTMLElement) => el.offsetLeft + el.offsetWidth / 2

/**
 * Where on the board the reader looks. It starts in the middle, and stays with
 * the same papers when others beside them come or go.
 */
export function useBoard() {
  const board = useRef<HTMLDivElement>(null)
  const looking = useRef<Side>('middle')

  useEffect(() => {
    const view = board.current!
    const columns = [...view.querySelectorAll<HTMLElement>('[data-side]')]
    const inUse = () => columns.filter((column) => column.offsetWidth)
    const say = (side: Side) => {
      looking.current = side
      view.dataset.looking = side
    }
    const look = () => {
      const at = view.scrollLeft + view.clientWidth / 2
      const away = (column: HTMLElement) => Math.abs(middleOf(column) - at)
      const [nearest] = inUse().sort((a, b) => away(a) - away(b))
      say(nearest.dataset.side as Side)
    }
    /** What was `off` the middle of the screen by so much still is. */
    const settle = () => {
      const shown = inUse()
      const column =
        shown.find(({ dataset }) => dataset.side === looking.current) ??
        shown.find(({ dataset }) => dataset.side === 'middle')!
      view.scrollLeft = middleOf(column) - view.clientWidth / 2
      // Papers that are shorter than the screen stay in sight beside long ones.
      view.style.setProperty('--room', view.clientHeight + 'px')
      for (const { offsetHeight, style } of shown)
        style.setProperty('--tall', offsetHeight + 'px')
      say(column.dataset.side as Side)
    }
    const watch = new ResizeObserver(settle)
    for (const el of [view, ...columns]) watch.observe(el)
    view.addEventListener('scroll', look, { passive: true })
    const letGo = dragByMouse(view)
    return () => {
      watch.disconnect()
      view.removeEventListener('scroll', look)
      letGo()
    }
  }, [])

  return {
    board,
    /** Brings that side of the board in front of the reader. */
    lookAt(side: Side) {
      const view = board.current!
      const column = view.querySelector<HTMLElement>(`[data-side='${side}']`)!
      view.scrollTo({
        left: middleOf(column) - view.clientWidth / 2,
        behavior: animateBooks() ? 'smooth' : 'instant',
      })
    },
  }
}
