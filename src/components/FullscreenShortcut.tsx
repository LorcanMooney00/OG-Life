import { useState, useSyncExternalStore } from 'react'
import { Sheet, SheetClose } from './Design'
import { HomeScreenSteps } from './HomeScreenSteps'
import {
  inFullscreen,
  iphoneOnly,
  nativeDisplay,
  observeFullscreen,
  onHomeScreen,
  refusalNotice,
  setBrowserFullscreen,
} from '../lib/fullscreen'

export function FullscreenShortcut() {
  const active = useSyncExternalStore(observeFullscreen, inFullscreen)
  const [failed, setFailed] = useState(false)
  const [steps, setSteps] = useState(false)
  const explain = iphoneOnly && !onHomeScreen
  if (nativeDisplay || active || !(document.fullscreenEnabled || explain))
    return null
  return (
    <>
      <button
        className="fullscreen-shortcut"
        type="button"
        aria-label="Open full screen"
        title="Open full screen"
        onClick={() => {
          if (explain) return setSteps(true)
          // On the Overview `NoFullscreen` says it: on a phone this hangs on the wall there,
          // and is as small or as large as the reader has that.
          const say = refusalNotice() ?? setFailed
          say(false)
          void setBrowserFullscreen(true).catch(() => say(true))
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
      {steps && (
        <Sheet title="Full screen" onClose={() => setSteps(false)}>
          <div className="sheet-heading">
            <h2>Full screen</h2>
            <SheetClose>Done</SheetClose>
          </div>
          <HomeScreenSteps />
        </Sheet>
      )}
      {failed && (
        <button className="fullscreen-error" onClick={() => setFailed(false)}>
          Full screen unavailable. Tap to dismiss.
        </button>
      )}
    </>
  )
}
