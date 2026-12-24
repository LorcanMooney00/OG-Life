/** What the browsers do by themselves is over in a sixth of a second. */
const PACE = 460

/**
 * Moves a page to another place at the pace of a hand, or at once for those who
 * prefer less motion. It lets go as soon as someone moves the page themselves.
 */
export function slidePage(page: HTMLElement, to: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    page.scrollTop = to
    return
  }
  const from = page.scrollTop
  const start = performance.now()
  let at = from
  function step(now: number) {
    if (Math.abs(page.scrollTop - at) > 1) return
    const done = Math.min(1, Math.max(0, (now - start) / PACE))
    page.scrollTop = from + (to - from) * (1 - Math.cos(Math.PI * done)) * 0.5
    at = page.scrollTop
    if (done < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
