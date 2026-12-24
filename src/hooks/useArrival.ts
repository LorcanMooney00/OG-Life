import { useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * A new value every time a page is opened, from the shelf, by a link or by going
 * back. Turning to another day or week in the same book leaves it as it is.
 */
export function useArrival() {
  const { key } = useLocation()
  const opened = useNavigationType() !== 'REPLACE'
  const [arrival, setArrival] = useState(key)
  if (opened && arrival !== key) setArrival(key)
  return arrival
}
