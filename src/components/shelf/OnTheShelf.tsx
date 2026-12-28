import type { RefObject } from 'react'
import { addressOf, indexOf } from '../../lib/addresses'
import { formatLongDate, parseYmd } from '../../lib/date'
import { row as slots, type VolumeId } from '../../lib/notebooks'
import { useSpace } from '../../lib/space'
import { useCovers } from '../useCovers'
import { PictureButtons } from './PictureButtons'
import type { useShelf } from './useShelf'

const album = indexOf('album')

/**
 * All there is to press on the open shelf: the books and the jar of pens, the card of the
 * index, the pictures and the album. The scene draws them, and these lie over its picture.
 */
export function OnTheShelf({
  screen,
  around,
  row,
  lifted,
  lift,
  browsing,
  browse,
  choose,
}: {
  /** The book that is open under the shelf. */
  screen: VolumeId
  around: ReturnType<typeof useShelf>
  row: RefObject<HTMLDivElement | null>
  /** The book that is out of the row, or -1. */
  lifted: number
  lift: (index: number) => void
  /** Whether the index lies over it. */
  browsing: boolean
  browse: () => void
  choose: (url: string) => void
}) {
  const { prefs, invites } = useSpace()
  const { covers } = useCovers()
  const { spots, pictures } = around
  const marked = prefs.markedDay
  /** What brings a book out of the row while a finger or a mouse is on it. */
  const lifts = (index: number) => ({
    // Not one that only slides in under a mouse.
    onPointerDown: () => lift(index),
    onPointerMove: () => lift(index),
    onPointerLeave: () => lift(-1),
    onBlur: () => lift(-1),
  })
  return (
    <div
      className="shelf-stage"
      data-drawn={spots !== null || undefined}
      inert={browsing}
      // Whatever a keyboard comes to is in sight, before it says so.
      onFocusCapture={(e) => {
        if (e.target.matches(':focus-visible:not(.shelf-album)'))
          around.lookAt()
      }}
    >
      <div className="book-row" ref={row}>
        {slots.map((book, i) => {
          return (
            <div
              key={book.id}
              className="book-slot"
              data-jar={book.id === 'home' || undefined}
              style={
                spots
                  ? (spots.books[i] ?? spots.jar)
                  : { background: covers[i].cloth }
              }
            >
              <button
                aria-current={book.id === screen ? 'page' : undefined}
                aria-label={covers[i].name}
                data-lifted={i === lifted || undefined}
                {...lifts(i)}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) lift(i)
                }}
                onClick={() => choose(book.url)}
              >
                <span>{covers[i].name}</span>
              </button>
              {book.id === 'calendar' && marked && (
                <button
                  className="shelf-ribbon"
                  aria-label={
                    'Open bookmark ' + formatLongDate(parseYmd(marked))
                  }
                  onClick={() =>
                    choose(addressOf('calendar', { date: marked }))
                  }
                />
              )}
              {book.id === 'settings' && invites.some((i) => i.incoming) && (
                <span className="invite-dot" aria-label="Pending invitation" />
              )}
            </div>
          )
        })}
      </div>
      <button className="library-card" style={spots?.card} onClick={browse}>
        <b>Shelf index</b>
        <span>Find a page</span>
      </button>
      {spots && pictures && <PictureButtons {...around} pictures={pictures} />}
      <button
        className="shelf-album"
        style={spots?.album}
        aria-label={covers[album].name}
        aria-current={screen === 'album' ? 'page' : undefined}
        data-lifted={lifted === album || undefined}
        {...lifts(album)}
        onFocus={(e) => {
          if (!e.currentTarget.matches(':focus-visible')) return
          around.lookAt('album')
          lift(album)
        }}
        onClick={() => choose(addressOf('album'))}
      >
        <span>{covers[album].name}</span>
      </button>
    </div>
  )
}
