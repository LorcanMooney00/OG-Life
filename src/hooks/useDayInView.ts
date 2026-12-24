import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useArrival } from './useArrival'

/**
 * Brings a day of a list into view, or the first one after it. It does so once
 * each time the address asks for a day, so nothing that is loaded or changed
 * later moves the page under somebody's thumb.
 */
export function useDayInView(ymd: string, today: string) {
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
    const show = (page: Element) => {
      const days = [
        ...list.current!.querySelectorAll<HTMLElement>('[data-day]'),
      ]
      const day =
        days.find((el) => el.dataset.day! >= ymd) ??
        list.current!.lastElementChild!
      const { top, bottom } = day.getBoundingClientRect()
      const edge = page.getBoundingClientRect()
      const tab = document.querySelector('.hold-notch')?.getBoundingClientRect()
      if (top >= edge.top && bottom <= (tab?.top ?? edge.bottom)) return
      // The name of a month stays with its first day.
      const name = day.previousElementSibling
      ;(name?.matches('h2') ? name : day).scrollIntoView({ block: 'start' })
    }
    // The app sends a book that is opened to its top, later in this same frame.
    requestAnimationFrame(async () => {
      const page = list.current?.closest('.app-scroll')
      if (!page) return
      show(page)
      // Until the handwriting is there, the lines before it break elsewhere.
      const { scrollTop } = page
      await document.fonts.ready
      if (list.current && page.scrollTop === scrollTop) show(page)
    })
  }, [ymd, today, key, arrival])
  return list
}
