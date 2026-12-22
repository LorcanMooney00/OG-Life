/**
 * The last lists loaded from the server, kept on this device so OG Life opens
 * straight to them, with or without a connection. Cleared on sign out.
 */
const prefix = (userId: string) => 'og:cache:' + userId + ':'

export function readCache<T>(userId: string, name: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(prefix(userId) + name) ?? 'null')
  } catch {
    return null
  }
}

export function writeCache(userId: string, name: string, value: unknown) {
  try {
    localStorage.setItem(prefix(userId) + name, JSON.stringify(value))
  } catch {
    /* The server copy is still available. */
  }
}

export function clearCache(userId: string) {
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(prefix(userId))) localStorage.removeItem(key)
  } catch {
    /* Nothing was stored. */
  }
}
