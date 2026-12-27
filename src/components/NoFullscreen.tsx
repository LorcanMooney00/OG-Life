import { useEffect, useState } from 'react'
import { setRefusalNotice } from '../lib/fullscreen'

/** Says on the Overview that the browser won't go full screen. In a book that is said
 * right under the button, by `FullscreenShortcut`. */
export function NoFullscreen() {
  const [isRefused, setIsRefused] = useState(false)
  useEffect(() => {
    setRefusalNotice(setIsRefused)
    return () => setRefusalNotice()
  }, [])
  if (!isRefused) return null
  return (
    <div className="notice install" role="alert">
      <span>Full screen unavailable.</span>
      <button onClick={() => setIsRefused(false)}>Dismiss</button>
    </div>
  )
}
