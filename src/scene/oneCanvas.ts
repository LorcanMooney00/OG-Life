import type { Subject } from '../lib/bricks/album'
import type { Pictures } from '../lib/bricks/pictures'
import type { Look } from '../lib/notebooks'
import { Drawing, nothing } from './drawing'
import type { Gaze } from './gaze'
import type { LastBoard } from './lastBoard'
import { Pictures as Artwork } from './pictures'
import type { Picture } from './item'
import type { Renderer } from './renderer'
import { Shelf } from './shelf'
import { Pane } from './snow/pane'
import { Snowfall } from './snow/snowfall'

/**
 * The room with the bookcase, the whiteboard, and the book that opens, which share one
 * canvas. `shelf`, `wall` and `opening` say what each looks like, and `drawing` draws
 * the room for as long as anything moves in it. This has them dressed, and says which of
 * them has the canvas.
 */
export class OneCanvas {
  readonly renderer: Renderer
  protected pictures: Artwork
  protected shelf: Shelf
  protected snowfall: Snowfall
  protected drawing: Drawing
  protected fade?: Animation
  /** Set when a book is chosen from the shelf, so it is the one that moves. */
  picked = false
  protected isOpening = false
  /** Ends whatever still moves on the canvas, as something else takes its place. */
  protected giveWay = nothing

  constructor(
    look: Look,
    renderer: Renderer,
    wood: Picture,
    grain: Picture,
    gaze: Gaze,
  ) {
    this.renderer = renderer
    this.pictures = new Artwork(look, renderer, wood, grain)
    const shelf = (this.shelf = new Shelf(renderer, this.pictures, gaze))
    this.snowfall = new Snowfall(
      shelf,
      (lost) => new Pane(renderer, shelf.things.flakes!, lost),
    )
    this.drawing = new Drawing(renderer, shelf, this.snowfall)
    shelf.things.come = () => this.drawing.wake()
  }

  dress(look: Look) {
    this.pictures.dress(look)
  }

  /** The week that is on the cover of the album. One also sees that beside a small board,
   * and the pictures around the books. */
  dressAlbum(subject?: Subject) {
    this.pictures.album.show(subject)
    this.shelf.album.change()
    this.drawing.wake()
  }

  /** How far the pictures around the books are. */
  dressFrames(pictures: Pictures) {
    this.shelf.gallery.show(pictures)
    this.drawing.wake()
  }

  /** The board as somebody left it, which is how it hangs beside the books. */
  dressBoard(last?: LastBoard) {
    this.shelf.wall.remember(last)
  }

  /** Whether a page beneath the canvas is still hidden, or on its way. */
  get covering() {
    return this.isOpening || this.shelf.wall.isComing
  }

  /** Whether anything is moving, so that a photo had better wait. */
  get busy() {
    return this.drawing.isBusy || this.fade?.playState === 'running'
  }

  /** Takes a photo for the album. Only while nothing is moving. */
  photo(subject: Subject) {
    const photo = this.pictures.photos.take(subject)
    // It was taken on the canvas that the room may be on.
    this.drawing.wake()
    return photo
  }

  /** The way is free for whatever begins on the canvas now. */
  protected begin(isStill = false) {
    const { drawing, giveWay } = this
    this.fade?.cancel()
    this.giveWay = drawing.arrived = nothing
    giveWay()
    drawing.isStill = isStill
    drawing.isLeaving = false
    drawing.target = -1
  }
}
