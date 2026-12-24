import type { Page } from '../note'

/** Compared as times, because the server writes them with more digits. */
export const isLater = (a?: string, b?: string) =>
  !!a && (!b || Date.parse(a) > Date.parse(b))

/** The other person who wrote on the page last, since it was like this. */
export function writerSince(
  was: Page | undefined,
  now: Page,
  me: string,
): string | undefined {
  return Object.keys(now.signed)
    .filter((id) => id !== me && isLater(now.signed[id], was?.signed[id]))
    .reduce<string | undefined>(
      (a, b) => (a && isLater(now.signed[a], now.signed[b]) ? a : b),
      undefined,
    )
}
