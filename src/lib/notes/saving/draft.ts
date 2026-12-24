import { wordsIn } from '../lines'
import { isTorn, type Note, type Page } from '../note'
import type { Step } from './steps'

/**
 * How a page should be, for as long as the server does not have it like that. It does
 * not say what was done, so one that was torn out and put back is as it was.
 */
export type Draft = {
  /** The page as both sides last had it. Version 0 is one the server doesn't have. */
  base: Page
  body: string
  /** Only when it was rubbed out bare: what to tear it out with. */
  full?: string
  /** When its words last changed here. */
  writtenAt: string
  /** Only when it should be other than on the server. */
  front?: boolean
  /** When it was torn out here, or null when it belongs in the book. */
  tornAt?: string | null
  /**
   * What was asked last, for as long as nobody knows if it got there. It only has a
   * body if there were words to send.
   */
  tried?: { body?: string }
  /** What was sent before and was not there when the server was asked. It can still
   * arrive, for as long as the page has not changed. The last one comes first. */
  late?: string[]
  /** What the server would not have, until something else is done here. */
  refused?: Step[]
  /** Counts what was done by hand, so that two tabs can tell whose is newer. */
  edits: number
}

export const newPage = (id: string, me: string, now: string): Note => ({
  id,
  creator: me,
  createdAt: now,
  body: '',
  signed: { [me]: now },
  front: false,
  version: 0,
})

export const draftOf = (base: Page): Draft => ({
  base,
  body: base.body,
  writtenAt: base.createdAt,
  edits: 0,
})

export const sameWords = (a: string, b: string) =>
  a === b || wordsIn(a) === wordsIn(b)
/** Rubbing a page out bare is not writing on it. */
export const hasOtherWords = (body: string, before: string) =>
  wordsIn(body) !== '' && !sameWords(body, before)

export const isOut = ({ base, tornAt }: Draft) =>
  tornAt === undefined ? isTorn(base) : tornAt !== null

/** The page to show, with what was done here already on it. */
export function pageOf(draft: Draft, me: string): Page {
  const { base, body, writtenAt, tornAt } = draft
  const page: Note = {
    id: base.id,
    creator: base.creator,
    createdAt: base.createdAt,
    body,
    signed: sameWords(body, base.body)
      ? base.signed
      : { ...base.signed, [me]: writtenAt },
    front: draft.front ?? base.front,
    version: base.version,
  }
  if (tornAt) return { ...page, tornBy: me, tornAt }
  return tornAt === undefined && isTorn(base)
    ? { ...page, tornBy: base.tornBy, tornAt: base.tornAt }
    : page
}

/** Leaves out what the server has as well, which can be all of it. */
export function tidy(draft: Draft): Draft | undefined {
  const { base, body, tried } = draft
  // Until it is known what got there, everything has to be said.
  if (tried) return draft
  const isGone = isOut(draft)
  // Only new words are worth taking a torn-out page through the book again.
  if (isGone && isTorn(base) && !hasOtherWords(body, base.body))
    return undefined
  const tornAt = isGone || isTorn(base) ? draft.tornAt : undefined
  const front = draft.front === base.front ? undefined : draft.front
  const isSaved = base.version !== 0 && body === base.body
  return isSaved && front === undefined && tornAt === undefined
    ? undefined
    : { ...draft, front, tornAt }
}
