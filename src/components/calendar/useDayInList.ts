import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useArrival } from '../../hooks/useArrival'

/**
 * Brings the day that a list is asked for into view, or the first one after it:
 * the one the page is opened on, or later the one of a plan that is new or has
 * moved. It does so once each time, so nothing that is loaded afterwards moves
 * the page under somebody's thumb.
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
    // Today is at the top, where every book opens.
    if (opened && ymd === today) return
    // The app puts a page that is opened at its top, right after this.
    queueMicrotask(() => list.current && void bring(list.current, ymd))
  }, [ymd, today, key, arrival])
  return list
}

async function bring(list: HTMLElement, ymd: string) {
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
  // The handwriting may still be on its way, and lines break elsewhere in it.
  // Then again, unless somebody has moved the page.
  const { scrollTop } = page
  await document.fonts.ready
  if (list.isConnected && page.scrollTop === scrollTop) show()
}
