import { useEffect, useLayoutEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useArrival } from '../../hooks/useArrival'
import { slidePage } from '../../lib/slidePage'

type Wish = {
  day: string
  /** For the to-dos of its week, which are right under it. */
  forTodos?: boolean
  /** Opening the page on a day is not a movement, choosing another day is. */
  moves: boolean
  /** Where on the screen the day has to stay while the month above it turns. */
  place?: number
}

/**
 * Brings the day that is chosen into view with all that is on it, and moves the
 * page no further than that takes. `day` goes on the element that holds it all.
 */
export function useDayInView(
  chosen: string,
  ready: boolean,
  forTodos: boolean,
) {
  const day = useRef<HTMLDivElement>(null)
  const wish = useRef<Wish | null>(null)
  const arrival = useArrival()
  const arrived = useRef('')
  // From the shelf no day is asked for, and the page starts at its top.
  const asked = useSearchParams()[0].has('date')

  useLayoutEffect(() => {
    if (arrived.current !== arrival) {
      arrived.current = arrival
      wish.current = asked ? { day: chosen, forTodos, moves: false } : null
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
    if (!wanted.moves) {
      const todos =
        wanted.forTodos && el.parentElement!.querySelector('.cal-week-left')
      const opened = todos || el
      return queueMicrotask(() => void openAt(opened as HTMLElement))
    }
    const from = page.scrollTop
    show(el, wanted.place === undefined)
    const to = page.scrollTop
    page.scrollTop = from
    slidePage(page, to)
  })

  // Whoever moves the page while the plans are on their way stays where they are.
  useEffect(() => {
    const page = pageOf(day.current!)
    const letGo = () => void (wish.current = null)
    page.addEventListener('wheel', letGo, { passive: true })
    page.addEventListener('touchmove', letGo, { passive: true })
    return () => {
      page.removeEventListener('wheel', letGo)
      page.removeEventListener('touchmove', letGo)
    }
  }, [])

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

const dateOf = (day: HTMLElement) =>
  day.closest('.cal')!.querySelector('.cal-day[aria-pressed="true"]')

/** All of the day, and its date in the month too if there is room for both. */
function show(day: HTMLElement, withDate: boolean) {
  const at = { block: 'nearest', behavior: 'instant' } as const
  const beside = matchMedia('(min-width: 871px)').matches
  if (withDate || beside) dateOf(day)?.scrollIntoView(at)
  day.scrollIntoView(at)
}

/** By then everything that opens with the page has arrived. */
const SETTLED = 1500

/**
 * Shows the day with as much as fits of what is above it, and again while the
 * page is still arriving: the handwriting takes more room or less than what
 * stands in for it, and a message may push everything down. Not once someone has
 * moved the page or chosen another day, and not for what comes later.
 */
async function openAt(day: HTMLElement) {
  const page = pageOf(day)
  const date = dateOf(day)
  let place = 0
  const open = () => {
    page.scrollTop = 0
    show(day, true)
    place = page.scrollTop
  }
  open()
  const watch = new ResizeObserver(() => {
    if (page.scrollTop === place && dateOf(day) === date) open()
  })
  watch.observe(day.closest('.workspace')!)
  page.style.overflowAnchor = 'none'
  const settled = new Promise((done) => setTimeout(done, SETTLED))
  await Promise.all([settled, document.fonts.ready])
  watch.disconnect()
  page.style.overflowAnchor = ''
}
