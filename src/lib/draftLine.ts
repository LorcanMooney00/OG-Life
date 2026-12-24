/**
 * What the half-written words of a list are kept under. The page for now goes
 * without its date, so that they are still there in the morning. What was begun
 * for a later page is on this line once that page has come.
 */
export function draftLine(
  drafts: Record<string, { text?: string } | undefined>,
  list: string,
  page: string,
  now: string,
) {
  const dated = list + ' ' + page
  return page === now && !drafts[dated]?.text ? list + ' now' : dated
}
