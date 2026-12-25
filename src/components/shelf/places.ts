import type { Pictures, Place } from '../../lib/bricks/pictures'
import type { Way } from '../../scene/gaze'

/** Where each picture is, seen from the books. */
export const ways: Record<Place, Way> = {
  day: [-1, 0],
  week: [0, 1],
  own: [1, 0],
}
export const names: Record<Place, string> = {
  day: 'Today’s picture',
  week: 'This week’s picture',
  own: 'Your own picture',
}
const none: Record<Place, string> = {
  day: 'No goals today',
  week: 'No goals yet',
  own: 'No goals yet',
}

export const placeAt = (at: Way) =>
  (Object.keys(ways) as Place[]).find(
    (place) => ways[place].join() === at.join(),
  )

/** What is still to do before it is whole. */
export function leftFor(pictures: Pictures, place: Place) {
  const { [place]: picture } = pictures
  const has = 'lake' in picture ? picture.lake.has : picture.has
  if (!has) return none[place]
  return picture.left ? picture.left + ' to go' : 'All done'
}
