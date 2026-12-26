import type { Subject } from '../lib/bricks/album'
import type { Look } from '../lib/notebooks'
import { handFont } from './art'
import { keepShown } from './keepShown'
import { Renderer } from './renderer'
import { loadRoom } from './roomArt'
import { Library } from './scene'

// The way in to the scene for the rest of the app. It gets everything ready
// once, and starts again if the device has lost its graphics. `scene` takes
// over from there.

export type { ShelfSpots } from './shelf'
export type ShelfScene = ReturnType<Library['showShelf']>

let library: Library | null = null
let renderer: Renderer | null = null
let loading: Promise<Library | null> | null = null
let look: Look | null = null
let onAlbum: Subject | undefined

/** Binds the books with someone's own names, cloth, handwriting and paper. */
export function dressLibrary(next: Look) {
  look = next
  void document.fonts.load('400 20px ' + handFont(next.hand))
  readyLibrary()?.dress(next)
}

/** Puts the last week that is over on the cover of the album. */
export function dressAlbum(subject?: Subject) {
  onAlbum = subject
  readyLibrary()?.dressAlbum(subject)
}

function image(src: string) {
  const el = new Image()
  el.src = src
  return el.decode().then(() => el)
}

/** Shaders take a while to build, so they start before the artwork is here. */
async function startRenderer() {
  // Let the page appear first.
  await new Promise((done) => setTimeout(done))
  return (renderer = new Renderer(
    matchMedia('(pointer: coarse), (max-width: 680px)').matches,
  ))
}

/** Null when this device cannot draw the books. The app works without them. */
export function prepareLibrary() {
  // Everything on it is gone, so start again, even if it had yet to finish.
  if (renderer?.lost) {
    renderer.canvas.remove()
    renderer = null
    library = null
    loading = null
  }
  const fonts = [
    '500 20px Literata',
    '600 20px Literata',
    '600 20px "Source Sans 3"',
    '400 20px Kalam',
    '700 20px Kalam',
  ]
  loading ??= Promise.all([
    startRenderer(),
    image('/walnut.webp'),
    image('/leather.webp'),
    Promise.all(fonts.map((font) => document.fonts.load(font))),
    loadRoom(),
  ])
    .then(async ([renderer, wood, grain]) => {
      // Asked any sooner, Safari would hold the page until every shader is
      // built, and the pictures above could not arrive in the meantime.
      await renderer.canCarve()
      const made = new Library(look!, renderer, wood, grain)
      await renderer.ready()
      // Someone may have renamed a book in the meantime.
      made.dress(look!)
      made.dressAlbum(onAlbum)
      return (library = made)
    })
    .catch((error) => {
      console.warn('Book artwork is unavailable', error)
      return null
    })
  return loading
}

export function readyLibrary() {
  return library && !library.renderer.lost ? library : null
}

/** Draws on the canvas, and again if the device takes the graphics away. */
export const showOnCanvas = (
  show: (library: Library, isAgain: boolean) => () => void,
) => keepShown({ ready: readyLibrary, prepare: prepareLibrary }, show)
