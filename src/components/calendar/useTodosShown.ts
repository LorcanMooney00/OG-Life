import { useState } from 'react'
import { useNewAddress } from '../../hooks/useNewAddress'
import { readCache, writeCache } from '../../lib/deviceCache'
import { useSpace } from '../../lib/space'

/**
 * Whether the to-dos at the top of the agenda are unfolded. Folded by hand, they are
 * still folded the next time. An address that asks for them unfolds them, that once.
 */
export function useTodosShown(forTodos: boolean) {
  const { me } = useSpace()
  const [shown, setShown] = useState(
    () => forTodos || !readCache<boolean>(me.id, 'todos-folded'),
  )
  useNewAddress(() => {
    if (forTodos) setShown(true)
  })
  const toggle = () => {
    setShown(!shown)
    writeCache(me.id, 'todos-folded', shown)
  }
  return [shown, toggle] as const
}
