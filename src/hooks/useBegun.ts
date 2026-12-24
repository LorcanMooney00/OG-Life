import { useState } from 'react'
import type { Kept } from '../components/WritingLine'
import { isBegun } from '../lib/draftLine'
import { useReopened } from './useReopened'

/**
 * Whether there are half-written words on a line, or were since the page was
 * opened. What the line is in must not go while someone is writing on it.
 */
export function useBegun([drafts]: Kept, line: string) {
  const now = isBegun(drafts, line)
  const [begun, setBegun] = useState(now)
  if (now && !begun) setBegun(true)
  useReopened(() => setBegun(now))
  return begun
}
