import { useState } from 'react'

/** True from the first time on, for words that leave their room behind them. */
export function useEver(value: boolean) {
  const [ever, setEver] = useState(value)
  if (value && !ever) setEver(true)
  return ever
}
