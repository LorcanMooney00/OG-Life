import type { Subject } from '../lib/bricks/album'
import type { Look } from '../lib/notebooks'
import { handFont } from './art'
import { image } from './image'
import { Renderer } from './renderer'
import { fetchMaterials, makeMaterials } from './room/materials'
import { Library } from './scene'
import type { BoardPage } from './wall'

// The way in to the scene for the rest of the app. It gets everything ready
// once, and starts again if the device has lost its graphics. `scene` takes
// over from there.

export type { ShelfSpots } from './shelf'
export type { BoardPage } from './wall'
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
    fetchMaterials(),
    Promise.all(fonts.map((font) => document.fonts.load(font))),
  ])
    .then(async ([renderer, wood, grain, images]) => {
      // Asked any sooner, Safari would hold the page until every shader is
      // built, and the pictures above could not arrive in the meantime.
      await renderer.canCarve()
      const walnut = renderer.picture(wood, 'wood')
      const hide = renderer.picture(grain, 'grain')
      renderer.materials = makeMaterials(images, walnut, (image) =>
        renderer.picture(image),
      )
      const made = new Library(look!, renderer, walnut, hide)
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

/** A device that loses its graphics so often had better not be asked again. */
const LOST = 3

/**
 * Draws the room around the board for as long as the page with it is open, which the
 * returned function ends. Until that is there, and wherever it can't be drawn, the
 * page has pictures of its own.
 */
export function drawBoard(page: BoardPage) {
  const over = new AbortController()
  const { signal } = over
  let lost = 0
  async function draw() {
    const made = await prepareLibrary()
    if (signal.aborted || !made || made !== readyLibrary()) return
    made.stand(page)
    made.renderer.canvas.addEventListener(
      'webglcontextlost',
      () => {
        made.leaveBoard()
        if (++lost < LOST) again()
      },
      { once: true, signal },
    )
  }
  /** A phone may lose all of it while nobody is looking. */
  function again() {
    if (document.hidden) return
    const library = readyLibrary()
    if (library) library.refresh()
    else if (lost < LOST) void draw()
  }
  document.addEventListener('visibilitychange', again, { signal })
  window.addEventListener('pageshow', again, { signal })
  const looks = new MutationObserver(again)
  looks.observe(document.documentElement, {
    attributeFilter: ['data-appearance'],
  })
  const leave = page.follow(() => readyLibrary()?.follow())
  void draw()
  return () => {
    over.abort()
    looks.disconnect()
    leave()
    library?.leaveBoard()
  }
}
