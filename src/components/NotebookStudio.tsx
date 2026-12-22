import { useState, type CSSProperties } from 'react'
import { bindings } from '../lib/bindings'
import {
  books,
  cloths,
  hands,
  lookOf,
  papers,
  type Cover,
  type Hand,
  type Paper,
} from '../lib/notebooks'
import { useSpace } from '../lib/space'
import { Icon } from './Design'
import './NotebookStudio.css'

/** Names, cloth, handwriting and paper: what makes the books your own. */
export function NotebookStudio() {
  const { prefs, customize, me, partners } = useSpace()
  const [chosen, setChosen] = useState(0)
  const [failed, setFailed] = useState(false)
  const look = lookOf(prefs, me, partners)
  const { id, label } = books[chosen]
  const cover = look.covers[chosen]
  const own = prefs.books?.[id]
  const save = (changes: Parameters<typeof customize>[0]) =>
    setFailed(!customize(changes))
  const dress = (changes: Cover) =>
    save({ books: { ...prefs.books, [id]: { ...own, ...changes } } })
  return (
    <div className="studio form-stack">
      <div className="studio-books" role="group" aria-label="Choose a book">
        {books.map((book, i) => (
          <button
            key={book.id}
            type="button"
            aria-pressed={i === chosen}
            aria-label={look.covers[i].name}
            style={{ '--cloth': look.covers[i].cloth } as CSSProperties}
            onClick={() => setChosen(i)}
          >
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <path d={bindings[i].emblem} />
            </svg>
            <span>{look.covers[i].name}</span>
          </button>
        ))}
      </div>
      <label>
        Name on the cover
        <input
          maxLength={16}
          autoComplete="off"
          placeholder={label}
          value={own?.name ?? ''}
          onChange={(e) => dress({ name: e.target.value })}
        />
      </label>
      <div>
        <h3>Cover colour</h3>
        <div className="swatches" role="group" aria-label="Cover colour">
          {cloths.map(([name, cloth]) => (
            <button
              key={cloth}
              type="button"
              aria-label={name}
              aria-pressed={cover.cloth === cloth}
              style={{ '--sample': cloth } as CSSProperties}
              onClick={() => dress({ cloth })}
            >
              {cover.cloth === cloth && <Icon name="check" />}
            </button>
          ))}
        </div>
        {(own?.name || own?.cloth) && (
          <button
            type="button"
            className="text-action"
            onClick={() => save({ books: { ...prefs.books, [id]: {} } })}
          >
            Restore the original {label} book
          </button>
        )}
      </div>
      <div>
        <h3>Handwriting</h3>
        <div className="studio-hands" role="group" aria-label="Handwriting">
          {(Object.keys(hands) as Hand[]).map((hand) => (
            <button
              key={hand}
              type="button"
              data-hand={hand}
              aria-pressed={look.hand === hand}
              onClick={() => save({ hand })}
            >
              <b>Dinner at ours</b>
              <span>{hands[hand].label}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3>Paper</h3>
        <div className="studio-papers" role="group" aria-label="Paper">
          {(Object.keys(papers) as Paper[]).map((paper) => (
            <button
              key={paper}
              type="button"
              aria-pressed={look.paper === paper}
              onClick={() => save({ paper })}
            >
              <i data-paper={paper} aria-hidden="true" />
              <span>{papers[paper]}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="series-note">
        Your names go on the covers. These choices stay on this device.
      </p>
      {failed && (
        <p className="notice error" role="alert">
          Couldn’t save that. This device’s storage is full or turned off.
        </p>
      )}
    </div>
  )
}
