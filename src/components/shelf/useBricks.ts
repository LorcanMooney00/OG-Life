import { useMemo } from 'react'
import { useBuilders } from '../../hooks/useBuilders'
import { useKeptState } from '../../hooks/useKeptState'
import {
  buildUp,
  picturesOf,
  type Built,
  type Place,
} from '../../lib/bricks/pictures'
import { parseYmd } from '../../lib/date'
import type { Goal } from '../../lib/goals'

/** The pictures as this person sees them, and what they have built of them. */
export function useBricks(goals: Goal[] | undefined, open: boolean) {
  const { me, stone, stoneOf, today, rows } = useBuilders(goals, open)
  const [built, setBuilt] = useKeptState<Built>(me.id, 'bricks', {})
  const pictures = useMemo(
    () => rows && picturesOf(rows, parseYmd(today), { stone, stoneOf, built }),
    [rows, today, stone, stoneOf, built],
  )
  return {
    pictures,
    keep: (place: Place) =>
      pictures && setBuilt(buildUp(built, pictures, place)),
  }
}
