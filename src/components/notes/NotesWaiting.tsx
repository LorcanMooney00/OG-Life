/** The contents before they are there: lines waiting for words. */
export function NotesWaiting() {
  return (
    <section
      className="contents notes-sheet"
      role="status"
      aria-label="Opening your notes"
    >
      <div className="contents-head">
        <h1>Notes</h1>
      </div>
      <div className="contents-list notes-waiting">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    </section>
  )
}
