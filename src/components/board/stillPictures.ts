import { bookAt } from '../../lib/addresses'
import { rememberedUser } from '../../lib/supabaseClient'
import { image } from '../../scene/image'

/** Unpacks the pictures that the room is made of on this screen, see `still.css`. Left to
 * itself, a browser does so beside the page and shows everything else first. */
export function unpackStill(room: Element) {
  const all = getComputedStyle(room).getPropertyValue('--pictures')
  const files = all.matchAll(/url\(["']?(.+?)["']?\)/g)
  return Promise.allSettled(Array.from(files, ([, file]) => image(file)))
}

/** Begins with that before there is a room, for an app that opens on the Overview. */
export function unpackEarly() {
  const { pathname, search } = location
  if (pathname !== '/app' || bookAt(search) !== 'home') return
  if (!rememberedUser()) return
  const room = document.createElement('div')
  room.className = 'still-room'
  document.body.append(room)
  void unpackStill(room)
  room.remove()
}
