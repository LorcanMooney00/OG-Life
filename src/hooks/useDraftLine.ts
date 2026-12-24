import { useState } from 'react'
import type { Kept } from '../components/WritingLine'
import { draftLine } from '../lib/draftLine'

/**
 * The line that a list is written on. It stays the same for as long as the page
 * is open, so that no other words come up under the finger when these have been
 * written or rubbed out.
 */
export function useDraftLine(
  [drafts]: Kept,
  list: string,
  page: string,
  now: string,
) {
  const at = [list, page, now].join()
  const [line, setLine] = useState({ at: '', name: '' })
  if (line.at === at) return line.name
  const name = draftLine(drafts, list, page, now)
  setLine({ at, name })
  return name
}
