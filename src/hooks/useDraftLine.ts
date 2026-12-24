import type { Kept } from '../components/WritingLine'
import { draftLine } from '../lib/draftLine'
import { useHeld } from './useHeld'

/**
 * The line that a list is written on. No other words come up on it while its
 * page is open, not even when these have been written or rubbed out.
 */
export const useDraftLine = (
  [drafts]: Kept,
  list: string,
  page: string,
  now: string,
) => useHeld([list, page, now].join(), () => draftLine(drafts, list, page, now))
