/**
 * What is in sight of a paper while the paper itself is not. Each side of the
 * board has one, a page marker on its first paper, or it would get crowded.
 */
export function Flag({
  to,
  isNews,
  children,
}: {
  /** Which side of its paper it sticks out from. `up` is the head of a paper. */
  to: 'left' | 'right' | 'up'
  /** Someone else wrote it, so it has a marker wherever it hangs. */
  isNews?: boolean
  children: string
}) {
  return (
    <span
      className="board-flag"
      data-to={to}
      data-news={isNews || undefined}
      aria-hidden="true"
    >
      <span>{children}</span>
    </span>
  )
}
