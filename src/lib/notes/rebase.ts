import { hasOtherWords, isOut, newPage, sameWords, tidy } from './draft'
import type { Draft } from './draft'
import { merge } from './merge'
import { isTorn, type Page } from './note'
import { isLater, writerSince } from './signatures'
import { writerName } from './writers'

/** A request gives up after 15 seconds, and no two clocks are quite the same. */
const NEAR = 20_000

/** Whether what was tried last has reached the page that the server has now. */
export function gotThere({ base, tried }: Draft, found: Page, me: string) {
  if (!tried) return false
  if (merge(base.body, tried.body, found.body) === found.body) return true
  // Someone can have changed it again since. Then the time of the signature tells.
  const at = found.signed[me]
  return (
    (!base.version || isLater(at, base.signed[me])) &&
    Math.abs(Date.parse(at) - Date.parse(tried.at)) < NEAR &&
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
  return tidy({
    ...draft,
    base: found,
    body: merge(common, body, found.body, writers),
    tornAt,
    tried: undefined,
  })
}

/** The same for a page in a list, which does not tell what became of a try. */
export function follow(draft: Draft, page: Page, me: string) {
  const { base } = draft
  // A list can be a moment older than the answer to a save.
  if (page.version < base.version) return draft
  if (page.version > base.version || isTorn(page) !== isTorn(base))
    return rebase(draft, page, me)
  return page === base ? draft : tidy({ ...draft, base: page })
}

/** For a page that is nowhere any more, neither in the book nor torn out. */
function withoutPage(draft: Draft): Draft | undefined {
  const { base, body, tornAt } = draft
  if (!base.version) return { ...draft, tried: undefined }
  const isWritten = !isOut(draft) && hasOtherWords(body, base.body)
  if (tornAt !== null && !isWritten) return undefined
  const { id, creator, createdAt, signed, front } = base
  return tidy({
    ...draft,
    base: { ...newPage(id, creator, createdAt), signed },
    front: draft.front ?? front,
    tornAt: undefined,
    tried: undefined,
  })
}
