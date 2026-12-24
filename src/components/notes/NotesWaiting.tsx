/** Stands in for the pages that are still being read, or can't be. */
export function NotesWaiting({
  failed,
  others,
}: {
  failed: boolean
  /** Some that were only just written are there already. */
  others?: boolean
}) {
  if (failed)
    return (
      <p className="notes-quiet">
        Your {others && 'other '}notes couldn’t be loaded.
      </p>
    )
  return (
    <div
      className="notes-waiting"
      role="status"
      aria-label="Opening your notes"
    >
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  )
}
