import { hasOtherWords, newPage, sameWords, tidy } from './draft'
import type { Draft } from './draft'
import { bodyOf, linesOf, wordsIn } from '../lines'
import { merge, sideBySide } from './merge'
import { isTorn, writtenAt, type Page } from '../note'
import { writerSince } from './signatures'
import { writerName } from './writers'

/** So many are remembered. */
const SENT = 4

/** Words that were sent and can be there or still arrive. The last ones come first. */
const sent = ({ tried, late = [] }: Draft) =>
  tried?.body === undefined
    ? late
    : [...new Set([tried.body, ...late])].slice(0, SENT)

/**
 * What was sent and is on the page that the server has now, if anything is. When it
 * can't be told, because someone has changed that very line since, it counts as lost.
 * Then the line can be there twice, which is seen. One that is missing is not.
 */
export function arrived(draft: Draft, found: Page): string | undefined {
  const { body: base } = draft.base
  return sent(draft).find((body) => {
    const both = merge(base, body, found.body)
    // The words tell, if there were any. They can have been ticked since.
    return hasOtherWords(body, base)
      ? sameWords(both, found.body)
      : both === found.body
  })
}

/**
 * What both had before. When it can't be told whether the last words got there, a line
 * that they had taken away is not one that the other person rubbed out.
 */
function commonOf(draft: Draft, found: Page): string {
  const { body } = draft.base
  const [last] = sent(draft)
  const known = arrived(draft, found)
  if (known !== undefined || last === undefined) return known ?? body
  const rows = sideBySide(linesOf(body), linesOf(last), linesOf(found.body))
  return bodyOf(
    rows.flatMap(({ was, mine, theirs }) =>
      was && (mine || theirs) ? was : [],
    ),
  )
}

/** How the page should be, now that the server turns out to have this. */
export function rebase(
  draft: Draft,
  found: Page | null,
  me: string,
): Draft | undefined {
  if (!found) return withoutPage(draft)
  const { base, body } = draft
  const common = commonOf(draft, found)
  const { full = common } = draft
  const isWritten = hasOtherWords(body, common)
  let { tornAt } = draft
  if (isTorn(found)) {
    // Words bring it back into the book, and a tick does not.
    if (tornAt !== null && !isWritten) return undefined
    tornAt ??= null
  } else if (tornAt && !sameWords(found.body, common)) {
    // They wrote on it and could not know that it was being torn out.
    tornAt = undefined
  }

  const by = writerSince(base, found, me)
  const [mine, theirs] = [writerName(me), by && writerName(by)]
  const writers = mine && theirs ? { mine, theirs } : undefined
  const both = merge(common, body, found.body, writers)
  // If each rubbed out what the other had left, nobody meant the page to go. And one
  // who rubs it out bare tears it out, which does not count once they wrote on it.
  const isWhole = !wordsIn(both) !== !wordsIn(body)
  return tidy({
    ...draft,
    base: found,
    body: isWhole ? merge(common, full, found.body, writers) : both,
    tornAt,
    tried: undefined,
    late: found.version === base.version ? sent(draft) : undefined,
  })
}

/** A list can be from before a save that is known here. */
export const isBefore = (page: Page, known: Page) =>
  page.version < known.version &&
  Date.parse(writtenAt(page)) <= Date.parse(writtenAt(known))

/** The same for a page in a list, which does not tell what became of a try. */
export function follow(draft: Draft, page: Page, me: string) {
  const { base } = draft
  if (isBefore(page, base)) return draft
  if (page.version !== base.version || isTorn(page) !== isTorn(base))
    return rebase(draft, page, me)
  return page === base ? draft : tidy({ ...draft, base: page })
}

/** For a page that is nowhere any more, neither in the book nor torn out. */
function withoutPage(draft: Draft): Draft | undefined {
  const { base, body, tornAt } = draft
  if (base.version && tornAt !== null && !hasOtherWords(body, base.body))
    return undefined
  const { id, creator, createdAt, front } = base
  // It is added again. What both had in common still counts, in case it turns up.
  const again = { ...newPage(id, creator, createdAt), body: base.body }
  return tidy({
    ...draft,
    base: again,
    front: draft.front ?? front,
    tried: undefined,
    late: sent(draft),
  })
}
