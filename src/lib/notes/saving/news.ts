import { bodyOf, linesOf, wordsIn } from '../lines'
import { sideBySide } from './merge'
import { isTorn, type News, type Page } from '../note'
import { isLater, writerSince } from './signatures'

/** What was known of a page here, before the server told more of it. */
type Known = {
  /** As the server last had it. Undefined for one that is new here. */
  page?: Page
  /** What stood on it here, sent or not. */
  body?: string
  news?: News
  /** This person's new signature on it comes from here, not from another device. */
  wroteHere: boolean
}

/** What there is to tell of a page, now that the server has this. */
export function newsOf(
  found: Page,
  { page, body, news, wroteHere }: Known,
  me: string,
): News | undefined {
  if (isTorn(found)) {
    if (!found.tornBy || found.tornBy === me) return undefined
    if (page && isTorn(page)) return news
    // One that was written and torn out again since is nobody's loss here.
    if (!page && !found.signed[me]) return undefined
    return { was: body, ...news, by: found.tornBy }
  }
  const by = writerSince(page, found, me)
  if (!by) return news
  if (!wroteHere && isLater(found.signed[me], page?.signed[me])) return { by }
  // The oldest that has not been seen stays, however often they write.
  return news ? { ...news, by } : { by, was: body ?? null }
}

/** Nothing is left to tell when they have changed it back in the meantime. */
export const stillNews = (news: News, page: Page): News | undefined =>
  isTorn(page) || !news.was || wordsIn(news.was) !== wordsIn(page.body)
    ? news
    : undefined

/**
 * What is left of it after this person did something to the page. Without their own
 * lines in the page as it was, those would look like the other's.
 */
export function newsAfter(
  news: News,
  before: Page,
  after: Page | undefined,
): News | undefined {
  if (!after || isTorn(before) !== isTorn(after)) return undefined
  if (news.was === undefined || before.body === after.body) return news
  const [was, now, old] = [before.body, after.body, news.was ?? ''].map(linesOf)
  const lines = sideBySide(was, now, old).flatMap(({ was, mine, theirs }) =>
    was ? ((mine?.text === was.text ? theirs : mine) ?? []) : (mine ?? theirs!),
  )
  const body = bodyOf(lines)
  // All of it is new until there is something of this person's own.
  const isAllNew = news.was === null && !wordsIn(body)
  return isAllNew ? news : stillNews({ ...news, was: body }, after)
}
