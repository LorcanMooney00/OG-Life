import { heavy } from '../lib/heavy'
import type { BoardPage } from './boardPage'
import { nothing } from './drawing'
import { OneCanvas } from './oneCanvas'
import { HURRY } from './turn'

/** How quickly the room takes the place of a page that was open, or of the pictures that
 * the page with the board has of it. */
const COMES = { duration: 170, easing: 'ease-out' }

/** The board in the room, for as long as its page is open, and the turn to it. */
export class WithBoard extends OneCanvas {
  /** Ends hearing of it when the reader moves the board, or something on it changes. */
  private unfollow = nothing

  /** Hangs the board in the room. Says whether that can be drawn already. */
  protected hang(page: BoardPage) {
    const { drawing, shelf } = this
    if (shelf.wall.isHung) return true
    const hasSize = drawing.open(page.stage)
    shelf.wall.hang(page)
    drawing.mind(page.writing)
    this.unfollow = page.follow(() => drawing.follow())
    return hasSize
  }

  /** Draws the room around the board, for a reader who stands in front of that and has
   * only seen the pictures of it so far. Without `animate` it doesn't snow there, and
   * nothing grows slowly. */
  stand(page: BoardPage, animate: boolean) {
    const { drawing, shelf } = this
    if (shelf.wall.isHung) return
    shelf.things.weather.isStill = drawing.isStill = !animate
    drawing.arrival.rest(1)
    shelf.wall.rest(1)
    if (!this.hang(page)) return
    drawing.paint()
    drawing.wake()
    this.comeOver('stillThere', page.stage)
  }

  /** Looks at the board again all at once, for a reader who wants nothing to move. */
  faceBoard() {
    const { drawing, shelf } = this
    if (!shelf.wall.isHung) return
    this.begin(true)
    this.picked = false
    shelf.wall.rest(1)
    shelf.wall.arrange()
    drawing.paint()
    drawing.wake()
  }

  /** Whether that spot of the screen is on the bookcase, which one sees beside a small
   * board. */
  isOnBookcase(spot: [number, number]) {
    const { shelf } = this
    return !!shelf.room && shelf.wall.isOnBookcase(shelf.view(), spot)
  }

  /** Where somebody who looked straight at the board would have that spot of the screen. */
  straightOnBoard(spot: [number, number]) {
    const { shelf } = this
    return shelf.room ? shelf.wall.straight(shelf.view(), spot) : spot
  }

  /** Something may have happened to the picture, as while nobody could see it. */
  refresh() {
    this.shelf.wall.arrange()
    this.drawing.wake()
  }

  /** The page with the board is closed, or the device has taken the graphics away. */
  leaveBoard() {
    const { wall } = this.shelf
    if (!wall.isHung) return
    // A turn to it is over as well, or the page would stay hidden until somebody taps.
    this.giveWay()
    this.unfollow()
    wall.clear()
    this.snowfall.close()
    this.drawing.close()
  }

  /** From the books to the board that hangs beside them. */
  turnToBoard(
    page: BoardPage,
    /** The shelf was only closed again. */
    again: boolean,
    done: () => void,
  ) {
    const { drawing, picked, shelf } = this
    const { gaze, raised, wall } = shelf
    this.begin()
    heavy('toBoard', () => this.busy)
    this.picked = false
    if (!picked && !again) {
      raised.fill(0)
      gaze.rest()
      drawing.arrival.rest(1)
    }
    if (!again) {
      this.leaveBoard()
      wall.rest(0)
    }
    // It may hang elsewhere for them by now.
    if (wall.place === 'books') wall.arrange()
    if (!this.hang(page)) {
      wall.rest(1)
      done()
      return nothing
    }

    let isOver = false
    const end = () => {
      if (isOver) return
      isOver = true
      drawing.arrived = this.giveWay = nothing
      done()
    }
    drawing.arrived = this.giveWay = end
    wall.go(1)
    drawing.paint()
    drawing.complete()
    if (!picked && !again) this.comeOver('putBack', page.stage)
    return (gently = false) => {
      if (isOver) return
      end()
      if (gently) return wall.go(1, { pace: HURRY })
      drawing.stop()
      wall.rest(1)
      wall.arrange()
      drawing.paint()
      drawing.wake()
    }
  }

  /** The room comes up over what was there before, which stays until then: the paper of
   * the page that was open, or the pictures of the room. */
  private comeOver(what: 'putBack' | 'stillThere', stage: HTMLElement) {
    stage.dataset[what] = ''
    this.fade = this.renderer.canvas.animate({ opacity: [0, 1] }, COMES)
    const over = () => delete stage.dataset[what]
    this.fade.finished.then(over, over)
  }
}
