/**
 * The last lists loaded from the server, kept on this device so OG Life opens
 * straight to them, with or without a connection. What is half-written waits
 * here too. Cleared on sign out.
 */
export const cacheKey = (userId: string, name = '') =>
  'og:cache:' + userId + ':' + name

export function readCache<T>(userId: string, name: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(userId, name)) ?? 'null')
  } catch {
    return null
  }
}

export function writeCache(userId: string, name: string, value: unknown) {
  try {
    localStorage.setItem(cacheKey(userId, name), JSON.stringify(value))
  } catch {
    /* There is no room. Lists still come from the server. */
  }
}

function clear(isGoing: (key: string) => boolean) {
  try {
    for (const key of Object.keys(localStorage))
      if (isGoing(key)) localStorage.removeItem(key)
  } catch {
    /* Nothing was stored. */
  }
}

export const clearCache = (userId: string) =>
  clear((key) => key.startsWith(cacheKey(userId)))

/** What somebody left here whose session ended without signing out. Not of these. */
export const clearOtherCaches = (...userIds: string[]) =>
  clear(
    (key) =>
      key.startsWith('og:cache:') &&
      !userIds.some((id) => key.startsWith(cacheKey(id))),
  )
