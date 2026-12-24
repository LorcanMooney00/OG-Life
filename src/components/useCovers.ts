import { lookOf } from '../lib/notebooks'
import { useSpace } from '../lib/space'

/** How the books look on this device: their names, cloth and what is on them. */
export function useCovers() {
  const { prefs, me, partners } = useSpace()
  return lookOf(prefs, me, partners)
}
