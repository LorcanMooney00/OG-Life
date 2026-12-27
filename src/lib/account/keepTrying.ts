/** How long it waits between two tries, and how long it goes on with nobody there. */
const PAUSE = 10_000
const PATIENCE = 600_000
/** Coming back to a page is told in more than one way, and that is one return. */
const ONE_RETURN = 2_000

/** What tells that somebody is at the page, or has just come back to it. */
const signs = ['visibilitychange', 'focus', 'pointerdown', 'keydown']

/**
 * Tries something every ten seconds while the page is in sight, and at once when somebody
 * comes back to it. Ten minutes after the last sign of them it rests until there is one
 * again. Gives a way to end it.
 */
export function keepTrying(attempt: () => Promise<unknown>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let tried = Date.now()
  let until = tried + PATIENCE
  let isTrying = false
  let isOver = false

  function tryIn(ms: number) {
    clearTimeout(timer)
    timer = setTimeout(tryNow, ms)
  }
  async function tryNow() {
    if (document.hidden) return
    isTrying = true
    try {
      await attempt()
    } catch {
      /* There will be another one. */
    }
    isTrying = false
    tried = Date.now()
    if (!isOver && tried < until) tryIn(PAUSE)
  }
  function goOn() {
    if (document.hidden) return
    until = Date.now() + PATIENCE
    if (!isTrying) tryIn(Math.max(0, tried + ONE_RETURN - Date.now()))
  }

  tryIn(PAUSE)
  // On their way down, as not all of them come back up.
  const early = { capture: true }
  for (const sign of signs) window.addEventListener(sign, goOn, early)
  return () => {
    isOver = true
    clearTimeout(timer)
    for (const sign of signs) window.removeEventListener(sign, goOn, early)
  }
}
