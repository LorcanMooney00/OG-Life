import { Capacitor, registerPlugin } from '@capacitor/core'

export const nativeDisplay = Capacitor.getPlatform() === 'android'
export const display = registerPlugin<{
  getMode: () => Promise<{ enabled: boolean }>
  setMode: (options: { enabled: boolean }) => Promise<void>
}>('OgDisplay')

// An installed copy on Android opens full screen by itself, without a message.
const fullscreenMode = matchMedia('(display-mode: fullscreen)')
export function inFullscreen() {
  return !!document.fullscreenElement || fullscreenMode.matches
}

export function observeFullscreen(sync: () => void) {
  document.addEventListener('fullscreenchange', sync)
  fullscreenMode.addEventListener('change', sync)
  window.addEventListener('pageshow', sync)
  sync()
  return () => {
    document.removeEventListener('fullscreenchange', sync)
    fullscreenMode.removeEventListener('change', sync)
    window.removeEventListener('pageshow', sync)
  }
}

/**
 * Only ever call this from a button. The browser shows its own "to exit full
 * screen" message every time, and a page cannot turn that off, so going back
 * to full screen automatically would show it again and again.
 */
export async function setBrowserFullscreen(enabled: boolean) {
  if (enabled && !inFullscreen())
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  if (!enabled && document.fullscreenElement) await document.exitFullscreen()
}
