import { useMemo } from 'react'
import { useKeptState } from '../../hooks/useKeptState'
import {
  buildUp,
  picturesOf,
  type Built,
  type Place,
} from '../../lib/bricks/pictures'
import { myStone, otherStone } from '../../lib/bricks/stones'
import { readCache } from '../../lib/deviceCache'
import type { Goal } from '../../lib/goals'
import { useSpace } from '../../lib/space'

/** The pictures as this person sees them, and what they have built of them. */
export function useBricks(goals: Goal[] | undefined, open: boolean) {
  const { me, partners } = useSpace()
  const [built, setBuilt] = useKeptState<Built>(me.id, 'bricks', {})
  const stone = myStone(me, partners[0])
  const pictures = useMemo(() => {
    if (!open) return null
    // Settings has no goals of its own, so there it is the last ones known.
    const rows =
      goals ?? readCache<{ rows: Goal[] }>(me.id, 'goals')?.rows ?? []
    return picturesOf(rows, new Date(), {
      stone,
      stoneOf: (id) => (id === me.id ? stone : otherStone(stone)),
      built,
    })
  }, [open, goals, me.id, stone, built])
  return {
    pictures,
    keep: (place: Place) =>
      pictures && setBuilt(buildUp(built, pictures, place)),
  }
}
