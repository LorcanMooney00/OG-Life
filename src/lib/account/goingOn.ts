/** What somebody can want an account for, and the page where they go on with it. */
const pages = {
  partner: '/app/settings#partner',
  alerts: '/app/settings#notifications',
  /** So that nothing they have written gets lost. */
  keep: '/app',
}
export type Reason = keyof typeof pages

/** What the page about accounts is told by whatever leads to it. */
export type Arrival = {
  /** To make an account, and not to sign in. */
  create?: boolean
  why?: Reason
  /** Where to go on afterwards. */
  from?: string
  /** A link from an email led here, and it didn't work. */
  linkFailed?: boolean
} | null

/** For a link to that page. */
export const toAccount = (why: Reason) => ({
  to: '/login',
  state: { create: true, why, from: pages[why] } satisfies Arrival,
})

/** Only ever a page of ours. */
export const goingOnTo = (from: unknown) =>
  typeof from === 'string' && /^\/app(?:\/settings)?(?:[?#]|$)/.test(from)
    ? from
    : '/app'

/**
 * The same for the link in an email. The server adds more behind a `#`, so there a
 * section of Settings comes after a `?`.
 */
export const fromEmailTo = (place: string) =>
  place.startsWith('/app/settings') ? place.replace('#', '?') : '/app'
