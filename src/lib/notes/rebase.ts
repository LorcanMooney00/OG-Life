import { hasOtherWords, newPage, sameWords, tidy } from './draft'
import type { Draft } from './draft'
import { wordsIn } from './lines'
import { merge } from './merge'
import { isTorn, writtenAt, type Page } from './note'
import { isLater, writerSince } from './signatures'
import { writerName } from './writers'

/** No two clocks are quite the same, and a request gives up after 15 seconds. */
const [BEFORE, AFTER] = [-5_000, 20_000]

/** Whether what was tried last has reached the page that the server has now. */
export function gotThere(draft: Draft, found: Page, me: string) {
  const { base, tried, late } = draft
  if (!tried) return false
  const both = merge(base.body, tried.body, found.body)
  if (both === found.body) return true
  // The words tell, if there were any. They can have been ticked since.
  if (hasOtherWords(tried.body, base.body) && sameWords(both, found.body))
    return true
  // Someone can have changed it again since. Then the time of the signature tells,
  // if it can't be an older one. A page that nobody has seen yet has none.
  if (late) return false
  const at = found.signed[me]
  const passed = Date.parse(at) - Date.parse(tried.at)
  return (
    (!base.body || isLater(at, base.signed[me])) &&
    passed > BEFORE &&
    passed < AFTER &&
    Object.values(found.signed).some((other) => isLater(other, at))
  )
}

/** How the page should be, now that the server turns out to have this. */
export function rebase(
  draft: Draft,
  found: Page | null,
  me: string,
): Draft | undefined {
  if (!found) return withoutPage(draft)
  const { base, body, tried } = draft
  const common = gotThere(draft, found, me) ? tried!.body : base.body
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
  // If each rubbed out what the other had left, nobody meant the page to go.
  const isBare = !wordsIn(both) && wordsIn(body)
  return tidy({
    ...draft,
    base: found,
    body: isBare ? found.body : both,
    tornAt,
    tried: undefined,
    late: found.version === base.version ? draft.late || !!tried : undefined,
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
  const { base, body, tornAt, tried } = draft
  if (base.version && tornAt !== null && !hasOtherWords(body, base.body))
    return undefined
  const { id, creator, createdAt, signed, front } = base
  // It is added again. What both had in common still counts, in case it turns up.
  const again: Page = {
    ...newPage(id, creator, createdAt),
    body: base.body,
    signed,
  }
  return tidy({
    ...draft,
    base: again,
    front: draft.front ?? front,
    tried: undefined,
    late: draft.late || !!tried,
  })
}
