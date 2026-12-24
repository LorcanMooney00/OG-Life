/**
 * What the half-written words of a list are kept under. The page for now goes
 * without its date, so that they are still there in the morning. What was begun
 * for a later page is on it too, from the day that page has come.
 */
export function draftLine(
  drafts: Record<string, { text?: string } | undefined>,
  list: string,
  page: string,
  now: string,
) {
  const early = list + ' for '
  if (page > now) return early + page
  if (page < now) return list + ' ' + page
  const due = Object.keys(drafts).filter(
    (line) =>
      line.startsWith(early) &&
      line <= early + now &&
      drafts[line]?.text?.trim(),
  )
  // The latest comes first, and the others wait.
  return due.sort().pop() ?? list + ' now'
}
