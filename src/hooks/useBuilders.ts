import { useMemo } from 'react'
import { myStone, otherStone } from '../lib/bricks/stones'
import type { StoneOf } from '../lib/bricks/tasks'
import { toYmd } from '../lib/date'
import { readCache } from '../lib/deviceCache'
import type { Goal } from '../lib/goals'
import { useSpace } from '../lib/space'
import { useNow } from './useNow'

const none: Goal[] = []

/** What the brick pictures are built from, and in whose stones, `once` it is asked. */
export function useBuilders(goals: Goal[] | undefined, once: boolean) {
  const { me, partners } = useSpace()
  const stone = myStone(me, partners[0])
  const { id } = me
  return {
    me,
    stone,
    stoneOf: useMemo<StoneOf>(
      () => (by) => (by === id ? stone : otherStone(stone)),
      [id, stone],
    ),
    // A page that is left open starts a new day too.
    today: toYmd(useNow()),
    // Settings has no goals of its own, so there it is the last ones known.
    rows: useMemo(
      () =>
        once
          ? (goals ?? readCache<{ rows: Goal[] }>(id, 'goals')?.rows ?? none)
          : null,
      [once, goals, id],
    ),
  }
}
