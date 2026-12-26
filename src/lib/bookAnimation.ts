import { isStill } from './heavy'

const key = 'og:book-animations'
let session: boolean | undefined

export function bookAnimationsEnabled() {
  if (session !== undefined) return session
  try {
    return localStorage.getItem(key) !== 'off'
  } catch {
    return true
  }
}

export function setBookAnimations(enabled: boolean) {
  try {
    localStorage.setItem(key, enabled ? 'on' : 'off')
    session = undefined
  } catch {
    session = enabled
    // Keep the choice for this tab if storage is unavailable.
  }
}

export function animateBooks() {
  return (
    !isStill &&
    bookAnimationsEnabled() &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
