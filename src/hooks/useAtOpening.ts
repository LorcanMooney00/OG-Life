import { useState } from 'react'
import { useReopened } from './useReopened'

/**
 * As it was when the page was opened, for words that take up room. If they came
 * while it is looked at, what is under them would move away from the thumb.
 */
export function useAtOpening(value: boolean) {
  const [opened, setOpened] = useState<boolean | null>(value)
  useReopened(() => setOpened(null))
  if (opened === null) setOpened(value)
  return opened ?? value
}
