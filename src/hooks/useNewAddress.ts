import { useState } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Lets a page that is already open begin again when it is asked for something
 * else. `begin` sets the state of the component that uses this, before any of
 * it is drawn.
 */
export function useNewAddress(begin: () => void) {
  const { key } = useLocation()
  const [last, setLast] = useState(key)
  if (last === key) return
  setLast(key)
  begin()
}
