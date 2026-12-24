import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useArrival } from '../../hooks/useArrival'

/**
 * Brings the day that a list is asked for into view, or the first one after it:
 * the one the page is opened on, or later the one of a plan that is new or has
 * moved. Nothing that is loaded after that moves the page. Without a day it is
 * the to-dos that are asked for, at the top of the page.
 */
export function useDayInList(ymd: string, today: string) {
  const list = useRef<HTMLDivElement>(null)
  const { key } = useLocation()
  const arrival = useArrival()
  const last = useRef({ key: '', arrival: '' })
  useLayoutEffect(() => {
    if (last.current.key === key) return
    const opened = last.current.arrival !== arrival
    last.current = { key, arrival }
    // Every book opens at the top, and today is near enough to it.
    if (opened && (!ymd || ymd === today)) return
    if (!ymd) return list.current!.closest('.app-scroll')!.scrollTo(0, 0)
    // The app puts a page that is opened at its top, right after this.
    queueMicrotask(() => list.current && bring(list.current, ymd))
  }, [ymd, today, key, arrival])
  return list
}

function bring(list: HTMLElement, ymd: string) {
  const page = list.closest('.app-scroll')!
  const show = () => {
    const days = [...list.querySelectorAll<HTMLElement>('[data-day]')]
    const day =
      days.find((el) => el.dataset.day! >= ymd) ?? list.lastElementChild!
    const { top, bottom } = day.getBoundingClientRect()
    const seen = page.getBoundingClientRect()
    if (top >= seen.top && bottom <= seen.bottom) return
    // The name of a month stays with its first day.
    const name = day.previousElementSibling
    ;(name?.matches('h2') ? name : day).scrollIntoView({ block: 'start' })
  }
  show()
  // The handwriting may still be on its way, and lines break elsewhere in it. So
  // the day is held for a moment, or until somebody touches the page.
  const settling = new ResizeObserver(show)
  settling.observe(list.closest('.cal')!)
  const settled = () => settling.disconnect()
  setTimeout(settled, 3000)
  for (const touch of ['pointerdown', 'wheel', 'keydown'])
    addEventListener(touch, settled, { once: true, passive: true })
}
