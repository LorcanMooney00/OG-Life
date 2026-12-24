/** The contents before they are there: lines waiting for words. */
export function NotesWaiting({ failed }: { failed: boolean }) {
  return (
    <section className="contents notes-sheet">
      <div className="contents-head">
        <h1>Notes</h1>
      </div>
      {failed ? (
        <p className="notes-quiet">Your notes couldn’t be loaded.</p>
      ) : (
        <div
          className="contents-list notes-waiting"
          role="status"
          aria-label="Opening your notes"
        >
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      )}
    </section>
  )
}
