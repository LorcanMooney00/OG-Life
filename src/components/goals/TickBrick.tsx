import { useEffect, useId, useRef, useState } from 'react'
import { myStone, otherStone } from '../../lib/bricks/stones'
import { doneTogether, handOf, type Goal } from '../../lib/goals'
import { haptic } from '../../lib/haptics'
import { ignoreSecondTap, ONE_PRESS } from '../../lib/onePress'
import { useSpace } from '../../lib/space'
import { Brick } from './Brick'

/**
 * Beside a shared goal that is ticked: the brick it earned, in the stone of
 * whoever ticked it. A tap says that they did it together, and another takes
 * that back.
 */
export function TickBrick({
  goal,
  page,
  onChange,
}: {
  goal: Goal
  page: string
  onChange: (goal: Goal) => void
}) {
  const id = useId()
  const { me, partners } = useSpace()
  const hand = handOf(goal, page)
  const by = [me, ...partners].find((person) => person.id === hand?.by)
  // The others build nothing that is for both.
  const builds = goal.shared && (goal.kind === 'day' || goal.kind === 'week')
  const shown = builds && !!hand && !!by && partners.length > 0
  // Drawn when it is ticked, but simply there when the page opens.
  const [isNew, setIsNew] = useState(!shown)
  if (!shown && !isNew) setIsNew(true)
  const since = useRef(0)
  useEffect(() => {
    if (shown) since.current = performance.now()
  }, [shown])
  if (!shown) return null

  const mine = myStone(me, partners[0])
  const names = partners.map(({ name }) => name).join(' and ')
  return (
    <button
      type="button"
      className="tick-brick"
      data-new={isNew || undefined}
      aria-label={`${goal.title}, done together with ${names}`}
      aria-pressed={hand.together}
      aria-describedby={id}
      onClick={(e) => {
        // A partner's tick can put it under a thumb that is on its way down to
        // the bell.
        if (performance.now() - since.current < ONE_PRESS) return
        ignoreSecondTap(e)
        onChange(doneTogether(goal, page, !hand.together))
        haptic()
      }}
    >
      <Brick
        stone={by === me ? mine : otherStone(mine)}
        halved={hand.together}
      />
      <span id={id} hidden>
        Ticked by {by === me ? 'you' : by.name}
      </span>
    </button>
  )
}
