/**
 * A page marker that sticks out from the edge of a paper, so that its name is
 * in sight while the paper is not. It says what can be read there as well.
 */
export function Flag({
  to,
  children,
}: {
  /** Which side of the board it sticks out to, or `up` from a paper below. */
  to: 'left' | 'right' | 'up'
  children: string
}) {
  return (
    <span className="board-flag" data-to={to} aria-hidden="true">
      <span>{children}</span>
    </span>
  )
}
