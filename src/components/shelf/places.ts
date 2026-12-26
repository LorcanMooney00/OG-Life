import type { Pictures, Place } from '../../lib/bricks/pictures'
import type { Way } from '../../scene/gaze'

/** What there is to look at around the books: the pictures, and the album. */
export type Stop = Place | 'album'
/** Where each of them is, seen from the books. */
export const ways: Record<Stop, Way> = {
  day: [-1, 0],
  week: [0, 1],
  own: [1, 0],
  album: [0, 2],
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

export const stopAt = (at: Way) =>
  (Object.keys(ways) as Stop[]).find((stop) => ways[stop].join() === at.join())

/** What is still to do before it is whole. */
export function leftFor(pictures: Pictures, place: Place) {
  const { [place]: picture } = pictures
  const has = 'lake' in picture ? picture.lake.has : picture.has
  if (!has) return none[place]
  return picture.left ? picture.left + ' to go' : 'All done'
}
