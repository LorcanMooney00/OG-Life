import { animateBooks } from '../lib/bookAnimation'
import type { Subject } from '../lib/bricks/album'
import type { Pictures } from '../lib/bricks/pictures'
import { heavy, isLeftOut } from '../lib/heavy'
import type { Look } from '../lib/notebooks'
import { painted } from '../lib/pause'
import { handFont } from './art'
import type { BoardPage } from './boardPage'
import { Gaze } from './gaze'
import { image } from './image'
import { keepShown } from './keepShown'
import type { LastBoard } from './lastBoard'
import { Renderer } from './renderer'
import { fetchMaterials, makeMaterials } from './room/materials'
import { Library } from './scene'

// The way in to the scene for the rest of the app. It gets everything ready
// once, and starts again if the device has lost its graphics. `scene` takes
// over from there.

export type { LastBoard } from './lastBoard'
export type { Ink } from './whiteboard/ink'
export type { ShelfSpots } from './buttons'
export type { BoardPage } from './boardPage'
export type ShelfScene = ReturnType<Library['showShelf']>

let library: Library | null = null
let renderer: Renderer | null = null
let started: Promise<Renderer> | null = null
let loading: Promise<Library | null> | null = null
/** Those who have something to draw, and nothing yet to draw it with. */
const waiting: (() => void)[] = []
let look: Look | null = null
let onAlbum: Subject | undefined
let inFrames: Pictures | undefined
let onWall: LastBoard | undefined
const gaze = new Gaze()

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

/** Shows how far the pictures in the frames around the books are. */
export function dressFrames(pictures: Pictures) {
  inFrames = pictures
  readyLibrary()?.dressFrames(pictures)
}

/** Has the whiteboard hang beside the books as somebody left it, while it isn't open. */
export function dressBoard(last?: LastBoard) {
  onWall = last
  readyLibrary()?.dressBoard(last)
}

/** Shaders take a while to build, so they start before the artwork is here, but after
 * the page can be read, which all of this would hold up. */
async function startRenderer() {
  await painted()
  heavy('start', () => !library || library.busy)
  const made = new Renderer(
    matchMedia('(pointer: coarse), (max-width: 680px)').matches,
  )
  renderer = made
  await made.furnish()
  return made
}

/** Null when this device cannot draw the books. The app works without them. */
export function prepareLibrary() {
  if (isLeftOut('start')) return Promise.resolve(null)
  // Everything on it is gone, so start again, even if it had yet to finish.
  if (renderer?.lost) {
    renderer.canvas.remove()
    renderer = library = started = loading = null
  }
  const fonts = [
    '500 20px Literata',
    '600 20px Literata',
    '600 20px "Source Sans 3"',
    '400 20px Kalam',
    '700 20px Kalam',
  ]
  loading ??= Promise.all([
    (started ??= startRenderer()),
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
      renderer.materials = await makeMaterials(images, walnut, (image) =>
        renderer.picture(image),
      )
      const made = new Library(look!, renderer, walnut, hide, gaze)
      await renderer.ready()
      // Someone may have renamed a book in the meantime.
      made.dress(look!)
      made.dressAlbum(onAlbum)
      if (inFrames) made.dressFrames(inFrames)
      if (onWall) made.dressBoard(onWall)
      library = made
      waiting.splice(0).forEach((go) => go())
      return made
    })
    .catch((error) => {
      console.warn('Book artwork is unavailable', error)
      // Something didn't come over a bad line, so whoever opens the shelf next asks again.
      if (error instanceof DOMException) loading = null
      return null
    })
  return loading
}

/** Waits until there is one. What there is to see `first` has the line and the page for
 * itself until then. Where it fails, somebody else may ask again later. */
async function libraryThere(first?: () => Promise<void>) {
  await first?.()
  if (await prepareLibrary()) return
  await new Promise<void>((go) => waiting.push(go))
}

export function readyLibrary() {
  return library && !library.renderer.lost ? library : null
}

/** Draws on the canvas, and again if the device takes the graphics away. */
export const showOnCanvas = (
  show: (library: Library, isAgain: boolean) => () => void,
  first?: () => Promise<void>,
) =>
  keepShown({ ready: readyLibrary, prepare: () => libraryThere(first) }, show)

/**
 * Draws the room around the board for as long as the page with it is open, which the
 * returned function ends. Until that is there, and wherever it can't be drawn, there are
 * pictures of it, see `StillRoom`.
 */
export const drawBoard = (page: BoardPage) =>
  showOnCanvas((library) => {
    if (library.renderer.lacksBoard) return () => {}
    library.stand(page, animateBooks())
    // The picture may be gone after nobody could see it, and in the dark it is another.
    const again = () => {
      if (!document.hidden) library.refresh()
    }
    document.addEventListener('visibilitychange', again)
    const looks = new MutationObserver(again)
    looks.observe(document.documentElement, {
      attributeFilter: ['data-appearance'],
    })
    return () => {
      looks.disconnect()
      document.removeEventListener('visibilitychange', again)
      library.leaveBoard()
    }
  }, page.shown)
