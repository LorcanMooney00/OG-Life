import { hasClicks, olderOf, type Turned } from './byWheel'
import { isGoingAcross } from './across'
import { isPageLarger } from './largerPage'
import type { Mover } from './mover'
import { onSlip, type IsElsewhere } from './onSlip'
import { between } from './rest'

/** Fingers on a trackpad come as a wheel with Ctrl. It turns by as much as this for each
 * time that they are e times as far apart, and never by so much at once as a real one. */
const APART = 100
const CLICK = 50
/** The same for a real wheel, which is calmer: a click makes it larger by 15 percent at
 * the most, however far a browser says that it turned, and by 6 at least. */
const TURNED = 700
const [LEAST, MOST] = [40, 100]
/** How slowly it follows that: it is almost there after three times as long. */
const SLOWLY = 60
/** Turned again so soon, it is still the same movement. */
const GOES_ON = 250

/** What Safari on a Mac tells of fingers on a trackpad, and on an iPhone of those on the
 * screen. */
type Gesture = UIEvent & { scale: number; clientX: number; clientY: number }

/**
 * Makes it larger and smaller around the pointer, with a trackpad or with a wheel while
 * Ctrl is held. The page would get larger otherwise, also where its head or the tab is
 * over the board.
 */
export function byTrackpad(
  view: HTMLElement,
  mover: Pick<Mover, 'enlarge'>,
  {
    isElsewhere = onSlip,
    withCmd = false,
  }: {
    isElsewhere?: IsElsewhere
    /** Whether Cmd does the same as Ctrl. */
    withCmd?: boolean
  } = {},
) {
  const page = view.closest('.app-frame') ?? view
  /** Whether Ctrl is really held. */
  let isKey = false
  /** Whether they make the page smaller again, which is up to the browser. */
  let isBrowsers = false
  let last = -Infinity
  /** How far apart they are since they began, and whether they are on the screen. */
  let apart = 1
  let isTouched = false

  function turn(event: Event) {
    const e = event as Turned
    const isHeld = e.metaKey ? withCmd : e.ctrlKey
    if (!isHeld || isElsewhere(e.target as Element)) return
    const isNew = e.timeStamp - last > GOES_ON
    last = e.timeStamp
    if (isNew) isBrowsers = isPageLarger()
    if (isBrowsers || !e.cancelable) return
    e.preventDefault()
    const { deltaY, deltaMode, clientX, clientY } = e
    if (!deltaY || isGoingAcross(e)) return
    // Some count in lines or pages, and a few of those are a click.
    const far = deltaMode ? MOST : Math.abs(deltaY)
    if (!isKey && !e.metaKey && far < CLICK)
      return mover.enlarge(Math.exp(-deltaY / APART), [clientX, clientY], 0)
    // A Mac says next to nothing for a click, if it isn't a quick one. Some wheels tell of
    // less than a whole one.
    const click = isNew ? 1 : Math.min(1, olderOf(e) / 120)
    const turned = between(far, hasClicks(e) ? LEAST * click : 0, MOST)
    const by = Math.exp((-Math.sign(deltaY) * turned) / TURNED)
    mover.enlarge(by, [clientX, clientY], SLOWLY)
  }

  function spread(event: Event) {
    const e = event as Gesture
    if (isElsewhere(e.target as Element)) return
    if (e.type === 'gesturestart') {
      isBrowsers = isPageLarger()
      apart = 1
    }
    if (isBrowsers) return
    e.preventDefault()
    const by = e.scale / apart
    apart = e.scale
    // Those on the screen are up to `byFingers`.
    if (!isTouched && by !== 1 && !isGoingAcross(e))
      mover.enlarge(by, [e.clientX, e.clientY], 0)
  }

  const over = new AbortController()
  const { signal } = over
  const first = { capture: true, passive: true, signal }
  page.addEventListener('wheel', turn, { passive: false, signal })
  for (const type of ['gesturestart', 'gesturechange', 'gestureend'])
    page.addEventListener(type, spread, { passive: false, signal })
  const held = (e: KeyboardEvent | PointerEvent) => void (isKey = e.ctrlKey)
  for (const type of ['keydown', 'keyup', 'pointermove'] as const)
    window.addEventListener(type, held, first)
  window.addEventListener('blur', () => (isKey = false), first)
  const touched = (e: TouchEvent) => void (isTouched = !!e.touches.length)
  for (const type of ['touchstart', 'touchend', 'touchcancel'] as const)
    window.addEventListener(type, touched, first)
  return () => over.abort()
}
