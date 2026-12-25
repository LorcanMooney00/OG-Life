import type { Pictures, Place } from '../../lib/bricks/pictures'
import { leftFor, names, ways } from './places'

/**
 * The pictures for a keyboard or a screen reader, as there is nothing to press on
 * the shelves themselves. The view goes along to whichever has the focus.
 */
export function PictureButtons({
  pictures,
  lookAt,
  build,
}: {
  pictures: Pictures
  lookAt: (place?: Place) => void
  build: (place: Place) => void
}) {
  return (
    <div className="sr-only" role="group" aria-label="Pictures you build">
      {(Object.keys(ways) as Place[]).map((place) => (
        <button
          key={place}
          onFocus={() => lookAt(place)}
          onBlur={() => lookAt()}
          onClick={() => {
            lookAt(place)
            build(place)
          }}
        >
          {names[place]}, {leftFor(pictures, place)}
        </button>
      ))}
    </div>
  )
}
