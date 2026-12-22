import { useState, useSyncExternalStore } from 'react'
import {
  inFullscreen,
  nativeDisplay,
  observeFullscreen,
  setBrowserFullscreen,
} from '../lib/fullscreen'

export function FullscreenShortcut() {
  const active = useSyncExternalStore(observeFullscreen, inFullscreen)
  const [failed, setFailed] = useState(false)
  if (nativeDisplay || active || !document.fullscreenEnabled) return null
  return (
    <>
      <button
        className="fullscreen-shortcut"
        type="button"
        aria-label="Open full screen"
        title="Open full screen"
        data-display-control=""
        onClick={() => {
          setFailed(false)
          void setBrowserFullscreen(true).catch(() => setFailed(true))
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6" />
        </svg>
      </button>
      {failed && (
        <button
          className="fullscreen-error"
          onClick={() => setFailed(false)}
          data-display-control=""
        >
          Full screen unavailable. Tap to dismiss.
        </button>
      )}
    </>
  )
}
