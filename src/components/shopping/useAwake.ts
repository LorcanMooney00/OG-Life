import { useEffect } from 'react'

/**
 * Keeps the screen on, as a phone that goes dark between two aisles has to be
 * unlocked with full hands. It is only a wish: a phone that is low on power may
 * refuse, and every phone lets go while the app is out of sight.
 */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let over = false
    const ask = async () => {
      if (document.hidden) return
      try {
        const given = await navigator.wakeLock.request('screen')
        if (over) await given.release()
        else lock = given
      } catch {
        /* Then it goes dark when it always does. */
      }
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      over = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release()
    }
  }, [on])
}
