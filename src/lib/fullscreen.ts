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

const fullscreenMode = matchMedia('(display-mode: fullscreen)')
export function inFullscreen() {
  return !!document.fullscreenElement || fullscreenMode.matches
}

export function observeFullscreen(sync: () => void) {
  document.addEventListener('fullscreenchange', sync)
  fullscreenMode.addEventListener('change', sync)
  window.addEventListener('pageshow', sync)
  // The first touch can restore fullscreen while Settings is mounting.
  sync()
  return () => {
    document.removeEventListener('fullscreenchange', sync)
    fullscreenMode.removeEventListener('change', sync)
    window.removeEventListener('pageshow', sync)
  }
}

let armed = false
let pending: Promise<void> | undefined
function enter() {
  if (!pending) {
    pending = document.documentElement
      .requestFullscreen({ navigationUI: 'hide' })
      .finally(() => {
        pending = undefined
      })
  }
  return pending
}

export async function setBrowserFullscreen(enabled: boolean) {
  if (enabled && !inFullscreen()) await enter()
  if (!enabled && document.fullscreenElement) await document.exitFullscreen()
  armed = false
  try {
    if (enabled) localStorage.setItem(key, 'yes')
    else localStorage.removeItem(key)
  } catch {
    // The current tab can still use fullscreen when storage is disabled.
  }
}

// Chrome grants touch activation at pointerup. A long press or swipe may
// never produce a click. Keep the preference separate from the current tab.
export function initFullscreen() {
  if (nativeDisplay || !document.fullscreenEnabled) return
  function arm() {
    armed = !inFullscreen() && prefersFullscreen()
  }
  function restore(e: Event) {
    if (!armed || !e.isTrusted || pending || document.hidden || inFullscreen())
      return
    if (
      e.target instanceof Element &&
      e.target.closest('[data-display-control], input[type=file]')
    )
      return
    if (navigator.userActivation && !navigator.userActivation.isActive) return
    armed = false
    void enter().catch(() => {
      armed = prefersFullscreen()
    })
  }
  arm()
  window.addEventListener('pageshow', arm)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) arm()
  })
  document.addEventListener('pointerup', restore, true)
  document.addEventListener('touchend', restore, {
    passive: true,
    capture: true,
  })
  document.addEventListener('click', restore, true)
}
