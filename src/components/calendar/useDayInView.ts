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
    const { current: wanted } = wish
    if (!day.current || wanted?.day !== chosen) return
    if (wanted.place !== undefined)
      day.current.closest('.app-scroll')!.scrollTop +=
        placeOf(day.current) - wanted.place
    // Once its plans are here as well. After that, new ones move nothing.
    if (!ready) return
    wish.current = null
    const el = day.current
    // The app puts a page that is opened at its top, right after this.
    if (!wanted.moves) queueMicrotask(() => void openAt(el))
    else {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({
        block: 'nearest',
        behavior: still ? 'instant' : 'smooth',
      })
    }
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

/** Shows it from the start, with as much as fits of what is above it. */
async function openAt(el: HTMLElement) {
  const page = el.closest<HTMLElement>('.app-scroll')!
  const show = () => {
    page.scrollTop = 0
    el.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }
  show()
  // The handwriting may be on its way still, and takes more room or less than
  // what stands in for it. Then again, unless someone has moved the page.
  const { scrollTop } = page
  page.style.overflowAnchor = 'none'
  await document.fonts.ready
  page.style.overflowAnchor = ''
  if (page.scrollTop === scrollTop) show()
}

/** Measured round the sheet that is turning, which is not where it seems. */
function placeOf(el: HTMLElement) {
  return el.closest('.cal')!.getBoundingClientRect().top + el.offsetTop
}
