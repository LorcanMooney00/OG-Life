import type { Goal } from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { WhoSees } from './WhoSees'

/** Who can see a goal, and what that means. Only its writer can change it. */
export function SharedWith({
  goal,
  shared,
  onChange,
}: {
  /** As it was, if there is one yet. */
  goal?: Goal
  shared: boolean
  onChange: (shared: boolean) => void
}) {
  const { me, partners } = useSpace()
  if (!partners.length) return null
  const names = partners.map(({ name }) => name).join(' and ')
  if (goal && goal.creator !== me.id) {
    const writer = partners.find(({ id }) => id === goal.creator)
    return (
      <p className="series-note">
        {writer?.name ?? 'Your partner'} wrote this. You can both see, change
        and tick it.
      </p>
    )
  }
  return (
    <div className="goal-seen">
      <WhoSees shared={shared} onChange={onChange} />
      <p className="series-note" role="status">
        {shared
          ? names + ' can see, change and tick this too'
          : goal?.shared
            ? names + ' will no longer see this'
            : 'Only you can see this'}
      </p>
    </div>
  )
}
