/** What the browsers do by themselves is over in a sixth of a second. */
const PACE = 460

/** Another day may be chosen on the way to the first. Only the last one counts. */
let latest = 0

/**
 * Moves a page to another place at the pace of a hand, or at once for those who
 * prefer less motion. It lets go as soon as someone moves the page themselves.
 */
export function slidePage(page: HTMLElement, to: number) {
  const turn = ++latest
  const from = page.scrollTop
  if (to === from) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    page.scrollTop = to
    return
  }
  const start = performance.now()
  let at = from
  function step(now: number) {
    if (turn !== latest || Math.abs(page.scrollTop - at) > 1) return
    const done = Math.min(1, Math.max(0, (now - start) / PACE))
    page.scrollTop = from + (to - from) * (1 - Math.cos(Math.PI * done)) * 0.5
    at = page.scrollTop
    if (done < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
