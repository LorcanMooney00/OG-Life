/** What last week ended without, and the offer to carry it over. */
export function Leftovers({
  count,
  onShow,
  onMove,
}: {
  count: number
  /** Opens last week. */
  onShow: () => void
  onMove: () => void
}) {
  if (!count) return null
  return (
    <div className="week-left">
      <button type="button" onClick={onShow}>
        {count} left from last week
      </button>
      <button
        type="button"
        className="ink-link"
        onClick={(e) => {
          onMove()
          // The offer goes once it is taken, so carry on from the list itself.
          const list = e.currentTarget.closest('.week-left')!.parentElement!
          const heading = list.querySelector<HTMLElement>('h2')!
          heading.tabIndex = -1
          heading.focus({ preventScroll: true })
        }}
      >
        Move to this week
      </button>
    </div>
  )
}
