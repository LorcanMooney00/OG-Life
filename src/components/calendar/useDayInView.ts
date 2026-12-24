import { useLayoutEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useArrival } from '../../hooks/useArrival'

type Wish = {
  day: string
  /** Opening the page on a day is not a movement, choosing another day is. */
  moves: boolean
  /** Where on the screen the day has to stay while the month above it turns. */
  place?: number
}

/**
 * Brings the day that is chosen into view with all that is on it, and moves the
 * page no further than that takes. `day` goes on the element that holds it all.
 */
export function useDayInView(chosen: string, ready: boolean) {
  const day = useRef<HTMLDivElement>(null)
  const wish = useRef<Wish | null>(null)
  const arrival = useArrival()
  const arrived = useRef('')
  // From the shelf no day is asked for, and the page starts at its top.
  const asked = useSearchParams()[0].has('date')

  useLayoutEffect(() => {
    if (arrived.current !== arrival) {
      arrived.current = arrival
      wish.current = asked ? { day: chosen, moves: false } : null
    }
    const el = day.current
    const wanted = wish.current
    if (!el || wanted?.day !== chosen) return
    const page = pageOf(el)
    if (wanted.place !== undefined) page.scrollTop += placeOf(el) - wanted.place
    // Once its plans are here as well. After that, new ones move nothing.
    if (!ready) return
    wish.current = null
    // The app puts a page that is opened at its top, right after this.
    if (!wanted.moves) return queueMicrotask(() => void openAt(el))
    const from = page.scrollTop
    show(el, wanted.place === undefined)
    const top = page.scrollTop
    if (top === from || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return
    page.scrollTop = from
    page.scrollTo({ top, behavior: 'smooth' })
  })

  return {
    day,
    /** Call this just before turning to that day. */
    bring(ymd: string, staysPut = false) {
      const place = staysPut && day.current ? placeOf(day.current) : undefined
      wish.current = { day: ymd, moves: true, place }
    },
  }
}

const pageOf = (day: HTMLElement) => day.closest<HTMLElement>('.app-scroll')!

/** Measured round the sheet that is turning, which is not where it seems. */
const placeOf = (day: HTMLElement) =>
  day.closest('.cal')!.getBoundingClientRect().top + day.offsetTop

/** All of the day, and its date in the month too if there is room for both. */
function show(day: HTMLElement, withDate: boolean) {
  const at = { block: 'nearest', behavior: 'instant' } as const
  const beside = matchMedia('(min-width: 871px)').matches
  if (withDate || beside)
    day
      .closest('.cal')!
      .querySelector('.cal-day[aria-pressed="true"]')
      ?.scrollIntoView(at)
  day.scrollIntoView(at)
}

/** Shows the day with as much as fits of what is above it. */
async function openAt(day: HTMLElement) {
  const page = pageOf(day)
  const open = () => {
    page.scrollTop = 0
    show(day, true)
  }
  open()
  // The handwriting may be on its way still, and takes more room or less than
  // what stands in for it. Then again, unless someone has moved the page.
  const { scrollTop } = page
  page.style.overflowAnchor = 'none'
  await document.fonts.ready
  page.style.overflowAnchor = ''
  if (page.scrollTop === scrollTop) open()
}
