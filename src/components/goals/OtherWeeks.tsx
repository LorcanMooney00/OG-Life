/** What takes turns with a goal that comes every other week. */
export function OtherWeeks({
  words = '',
  start,
  onChange,
}: {
  words?: string
  /** The first day of the weeks between, as it is written. */
  start: string
  onChange: (words: string) => void
}) {
  return (
    <>
      <label>
        <span className="sr-only">For the other weeks</span>
        <input
          autoComplete="off"
          maxLength={240}
          placeholder="What about the other weeks?"
          value={words}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      {words.trim() && <p className="goal-start">Starts {start}</p>}
    </>
  )
}
