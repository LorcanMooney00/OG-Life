import { Capacitor, registerPlugin } from '@capacitor/core'

const key = 'og:fullscreen'
export const nativeDisplay = Capacitor.getPlatform() === 'android'
export const display = registerPlugin<{
  getMode: () => Promise<{ enabled: boolean }>
  setMode: (options: { enabled: boolean }) => Promise<void>
}>('OgDisplay')

// Phones and tablets stay in full screen unless it is turned off in Settings.
// On a computer it is only ever something you ask for.
const handheld = matchMedia('(hover: none) and (pointer: coarse)').matches

export function prefersFullscreen() {
  try {
    const choice = localStorage.getItem(key)
    return choice ? choice === 'yes' : handheld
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
  // Save first, so leaving on purpose is not mistaken for being knocked out.
  try {
    localStorage.setItem(key, enabled ? 'yes' : 'no')
  } catch {
    // The current tab can still use fullscreen when storage is disabled.
  }
  armed = false
  if (!enabled && document.fullscreenElement) await document.exitFullscreen()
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
  // The back gesture or a file picker can end full screen on a phone. The
  // next touch brings it back. Escape on a computer is always respected.
  if (handheld) document.addEventListener('fullscreenchange', arm)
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
