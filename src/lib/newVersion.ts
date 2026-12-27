import { AWAY_MS } from '../hooks/useReopened'

/** The new version has just taken the place of the old one, so the app is open already. */
export const hasReplaced = !!history.state?.hasReplaced
if (hasReplaced)
  history.replaceState({ ...history.state, hasReplaced: undefined }, '')

const typed =
  'textarea, input:not([type=checkbox], [type=radio], [type=date], [type=time], [type=color])'

/** Loading the page again would take something away: half-written words, or full screen. */
const isBusy = () =>
  !!document.fullscreenElement ||
  !!document.activeElement?.matches(typed + ', [contenteditable=true]') ||
  !!document.querySelector('dialog[open]') ||
  [...document.querySelectorAll<HTMLInputElement>(typed)].some((f) => f.value)

/**
 * A device opens the app as it kept it, and only then looks for a new version. That one
 * is shown as long as nobody has touched the page, or else when the app is opened again.
 */
export function showNewVersion() {
  const worker = navigator.serviceWorker
  // The first time there is no old version.
  if (!worker?.controller) return
  let isTouched = false
  let isThere = false
  let hiddenAt = 0
  function show() {
    if (!isThere || isTouched || isBusy()) return
    history.replaceState({ ...history.state, hasReplaced: true }, '')
    location.reload()
  }
  // The last one is all that Safari tells of two fingers on a trackpad.
  for (const touch of ['pointerdown', 'keydown', 'wheel', 'gesturestart'])
    addEventListener(touch, () => (isTouched = true), { passive: true })
  worker.addEventListener('controllerchange', () => {
    isThere = true
    show()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now()
    else if (Date.now() - hiddenAt > AWAY_MS) {
      isTouched = false
      show()
      // Without a signal it looks again the next time.
      worker.ready.then((app) => app.update()).catch(() => {})
    }
  })
}
