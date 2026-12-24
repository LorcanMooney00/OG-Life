import { useState } from 'react'
import { useNewAddress } from '../../hooks/useNewAddress'
import { todosIn } from '../../lib/addresses'
import { parseYmd, toYmd } from '../../lib/date'
import { readCache, writeCache } from '../../lib/deviceCache'
import { useSpace } from '../../lib/space'
import { weekOf } from '../../lib/weekPlans'
import type { PlanPage } from './pages'

/**
 * Which week the to-dos at the top of Upcoming are for, and whether they are
 * unfolded. Folded by hand, they are still folded the next time. An address
 * that asks for them unfolds them, that once.
 */
export function useUpcomingWeek({
  date,
  forTodos,
  today,
}: Pick<PlanPage, 'date' | 'forTodos' | 'today'>) {
  const { me } = useSpace()
  const thisWeek = weekOf(toYmd(today))
  // This week goes without its date, so that it is still this week tomorrow.
  const named = (day: Date) => {
    const week = weekOf(toYmd(day))
    return week === thisWeek ? '' : week
  }
  const [week, setWeek] = useState(forTodos ? named(date) : '')
  const [shown, setShown] = useState(
    () => forTodos || !readCache<boolean>(me.id, 'todos-folded'),
  )
  useNewAddress(() => {
    if (!forTodos) return
    setWeek(named(date))
    setShown(true)
  })
  const here = week && todosIn(parseYmd(week), today) === 'upcoming'
  return {
    monday: parseYmd(here ? week : thisWeek),
    shown,
    turnTo: (day: Date) => setWeek(named(day)),
    toggle: () => {
      setShown(!shown)
      writeCache(me.id, 'todos-folded', shown)
    },
  }
}
