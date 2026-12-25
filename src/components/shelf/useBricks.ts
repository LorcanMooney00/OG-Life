import { useMemo } from 'react'
import { useKeptState } from '../../hooks/useKeptState'
import { useNow } from '../../hooks/useNow'
import {
  buildUp,
  picturesOf,
  type Built,
  type Place,
} from '../../lib/bricks/pictures'
import { myStone, otherStone } from '../../lib/bricks/stones'
import { parseYmd, toYmd } from '../../lib/date'
import { readCache } from '../../lib/deviceCache'
import type { Goal } from '../../lib/goals'
import { useSpace } from '../../lib/space'

/** The pictures as this person sees them, and what they have built of them. */
export function useBricks(goals: Goal[] | undefined, open: boolean) {
  const { me, partners } = useSpace()
  const [built, setBuilt] = useKeptState<Built>(me.id, 'bricks', {})
  const stone = myStone(me, partners[0])
  // A shelf that is left open starts a new day too.
  const today = toYmd(useNow())
  const pictures = useMemo(() => {
    if (!open) return null
    // Settings has no goals of its own, so there it is the last ones known.
    const rows =
      goals ?? readCache<{ rows: Goal[] }>(me.id, 'goals')?.rows ?? []
    return picturesOf(rows, parseYmd(today), {
      stone,
      stoneOf: (id) => (id === me.id ? stone : otherStone(stone)),
      built,
    })
  }, [open, goals, today, me.id, stone, built])
  return {
    pictures,
    keep: (place: Place) =>
      pictures && setBuilt(buildUp(built, pictures, place)),
  }
}
