import { tornBy, type Who } from '../../lib/notes/contents'
import { writtenAt, type Note, type TornNote } from '../../lib/notes/note'
import { useNotes } from '../../lib/notes/useNotes'
import { monthOf, since } from '../../lib/notes/when'
import { ignoreSecondTap } from '../../lib/onePress'

type Props = {
  note?: Note
  /** In place of it, when it is not in the book any more. */
  torn?: TornNote
  now: Date
  who: Who
  undo?: () => void
  untickAll?: () => void
  tearOut: () => void
}

/** The end of a page: who signed it and when, and what can be done with it. */
export function NoteFoot(props: Props) {
  const { note, torn, now, who, undo, untickAll, tearOut } = props
  const { book } = useNotes()
  const { id, creator, signed } = (note ?? torn)!
  // Whoever began it stands first, so the names never change places.
  const names = Object.keys(signed).sort(
    (a, b) => Number(b === creator) - Number(a === creator),
  )
  return (
    <>
      {names.map((person) => (
        <p key={person} className="note-signed">
          <span>— {who(person)}</span> {since(signed[person], now)}
        </p>
      ))}
      {note ? (
        <div className="note-foot">
          <button
            className="notes-link"
            onClick={() => book.keepAtFront(id, !note.front)}
          >
            {note.front
              ? 'Put back under ' + monthOf(new Date(writtenAt(note)), now)
              : 'Keep at the front'}
          </button>
          {undo && (
            <button className="notes-link" onClick={undo}>
              Undo
            </button>
          )}
          <button
            className="notes-link"
            onClick={(e) => {
              ignoreSecondTap(e)
              tearOut()
            }}
          >
            Tear out
          </button>
        </div>
      ) : (
        <div className="note-foot">
          <p>{tornBy(torn!, who, now)}</p>
          <button className="notes-link" onClick={() => book.putBack(id)}>
            Put back
          </button>
        </div>
      )}
      {untickAll && (
        <div className="note-foot">
          <button className="notes-link" onClick={untickAll}>
            Untick all
          </button>
        </div>
      )}
    </>
  )
}
