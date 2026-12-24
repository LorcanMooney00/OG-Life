import { useState } from 'react'
import { readCache, writeCache } from '../lib/deviceCache'

/**
 * State that waits on this device. A phone often closes the app while another
 * one is looked at, and half-written words have to be there afterwards.
 */
export function useKeptState<T>(
  userId: string,
  name: string,
  first: T,
): [T, (value: T) => void] {
  const [value, setValue] = useState(() => readCache<T>(userId, name) ?? first)
  return [
    value,
    (next) => {
      setValue(next)
      writeCache(userId, name, next)
    },
  ]
}
