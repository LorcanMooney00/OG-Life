import { Capacitor, registerPlugin } from '@capacitor/core'

const key = 'og:fullscreen'
export const nativeDisplay = Capacitor.getPlatform() === 'android'
export const display = registerPlugin<{
  getMode: () => Promise<{ enabled: boolean }>
  setMode: (options: { enabled: boolean }) => Promise<void>
}>('OgDisplay')

export function prefersFullscreen() {
  try {
    return localStorage.getItem(key) === 'yes'
  } catch {
    return false
  }
}

export async function setBrowserFullscreen(enabled: boolean) {
  if (enabled && !document.fullscreenElement)
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  if (!enabled && document.fullscreenElement) await document.exitFullscreen()
  try {
    if (enabled) localStorage.setItem(key, 'yes')
    else localStorage.removeItem(key)
  } catch {
    /* Current session only when browser storage is disabled. */
  }
}

// Web fullscreen needs a fresh user gesture. Arm just one attempt per
// opening, so Back or Escape can always leave the current session.
export function initFullscreen() {
  if (
    nativeDisplay ||
    !document.fullscreenEnabled ||
    matchMedia('(display-mode: fullscreen)').matches
  )
    return
  function restore(e: MouseEvent) {
    if (!e.isTrusted) return
    document.removeEventListener('click', restore, true)
    if (
      !prefersFullscreen() ||
      document.fullscreenElement ||
      (e.target instanceof Element &&
        e.target.closest('[data-display-control]'))
    )
      return
    void setBrowserFullscreen(true).catch(() => {})
  }
  function arm() {
    if (prefersFullscreen()) document.addEventListener('click', restore, true)
  }
  arm()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') arm()
  })
}
