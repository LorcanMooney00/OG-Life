type Drafts = Record<string, { text?: string } | undefined>

/** Whether there are words on a line. A space alone is nothing. */
export const isBegun = (drafts: Drafts, line: string) =>
  !!drafts[line]?.text?.trim()

/**
 * What the half-written words of a list are kept under. The page for now goes
 * without its date, so that they are still there in the morning. What was begun
 * for a later page is on it too, from the day that page has come.
 */
export function draftLine(
  drafts: Drafts,
  list: string,
  page: string,
  now: string,
) {
  const early = list + ' for '
  if (page > now) return early + page
  if (page < now) return list + ' ' + page
  const due = Object.keys(drafts).filter(
    (line) =>
      line.startsWith(early) && line <= early + now && isBegun(drafts, line),
  )
  // The latest comes first, and the others wait.
  return due.sort().pop() ?? list + ' now'
}
