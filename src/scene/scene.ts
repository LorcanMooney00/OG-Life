import type { Pictures } from '../lib/bricks/pictures'
import { heavy } from '../lib/heavy'
import { ALBUM } from './album/artwork'
import type { Stock } from './art'
import type { BoardPage } from './boardPage'
import { spotsOf, viewOnPage, type ShelfSpots } from './buttons'
import { nothing } from './drawing'
import type { Way } from './gaze'
import { playOpening } from './opening/play'
import { planShot } from './opening/shot'
import { shelfOnShow } from './shelfOnShow'
import { WithBoard } from './withBoard'

/** The clock on the shelf goes on. */
const MINUTE = 20_000

/** What happens in the room: the bookcase is there, or the board beside it, and a book is
 * lifted out of the row and opens. */
export class Library extends WithBoard {
  /** Shows the bookcase and keeps it drawn until the returned function runs. */
  showShelf(
    host: HTMLElement,
    pictures: Pictures,
    place: (spots: ShelfSpots) => void,
    {
      animate,
      isAgain,
      isBack = false,
      isPicking = false,
      page,
    }: {
      animate: boolean
      /** The shelf was open already, as a plain one until the scene was ready, or was drawn
       * until the device took the graphics away. So nothing moves now. */
      isAgain: boolean
      /** Whether it was drawn, which it is again as the reader had it. */
      isBack?: boolean
      /** A finger goes along the books already, as they usually stand. */
      isPicking?: boolean
      /** The board beside it, if that is where the reader turns from. */
      page: BoardPage | null
    },
  ) {
    const { drawing, renderer, shelf } = this
    const { gallery, gaze, things, wall } = shelf
    this.begin(!animate)
    if (animate && !isAgain) heavy(page ? 'toShelf' : 'closes', () => this.busy)
    this.picked = false
    if (page && !wall.isHung) {
      wall.rest(1)
      this.hang(page)
    }
    // Whoever turns back halfway to the board does so from there. A shelf that they have
    // made larger before they turned is as they left it, and a smaller one as usual again.
    const isLeft =
      isBack ||
      (!!page && !isPicking && gaze.isFree && !gaze.isUsual && gaze.size >= 1)
    if (wall.place !== 'between') shelf.raised.fill(0)
    else if (!isLeft) gaze.to([0, 0])
    if (wall.place !== 'between' && !isLeft) gaze.rest()
    drawing.arrival.rest(animate && !isAgain && !page ? 0 : 1)
    gallery.show(pictures)
    things.weather.isStill = !animate
    drawing.placed = () => place(spotsOf(shelf.room!, renderer))
    drawing.moved = () =>
      host.style.setProperty('--view', viewOnPage(renderer, shelf.view()))
    if (!page) {
      drawing.open(host)
      // It may have got dark in the room.
      wall.arrange()
    }
    // The window may have become lower since the board was opened.
    drawing.arrange()
    const isTurning = !!page && animate && !isAgain
    if (isTurning) wall.go(0)
    else if (page) wall.rest(0)
    drawing.paint()
    if (isTurning) drawing.complete()
    else drawing.wake()
    // The clock goes on while nobody touches the shelf, and so does the year.
    const minute = setInterval(() => {
      if (things.isOld) drawing.arrange()
      drawing.again()
    }, MINUTE)
    return {
      ...shelfOnShow(drawing, shelf),
      stop: () => {
        clearInterval(minute)
        this.snowfall.close()
        drawing.moved = drawing.placed = nothing
        // The room is still there for the board.
        if (!wall.isHung) drawing.close()
      },
    }
  }

  lift(index: number) {
    this.drawing.target = index
    this.drawing.wake()
  }

  pick(index: number) {
    this.picked = true
    this.lift(index)
  }

  /**
   * One shot, from the shelf to the open page. The last leaf turns over a
   * clear window, so the page underneath is the real one from the start.
   */
  openBook(
    host: HTMLElement,
    page: DOMRect,
    index: number,
    {
      launch = false,
      side = 1,
      stock,
    }: { launch?: boolean; side?: number; stock: Stock },
    done: () => void,
  ) {
    const { drawing, pictures, picked, renderer, shelf } = this
    this.begin()
    heavy(launch ? 'launch' : 'opens', () => this.busy)
    this.leaveBoard()
    drawing.close()
    const fromShelf = picked || launch
    // A book can be chosen before the shelf has quite arrived.
    const late = picked ? 1 - drawing.arrival.at : 0
    const home: Way = index === ALBUM ? [0, 2] : [0, 0]
    // Off the shelf it goes from wherever the reader was looking.
    if (picked) shelf.gaze.to(home)
    else {
      shelf.raised.fill(0)
      shelf.gaze.rest(home)
    }
    this.picked = false
    const bounds = host.getBoundingClientRect()
    if (!drawing.mount(host) || !page.width || !page.height) {
      done()
      return nothing
    }
    const shot = planShot(
      { renderer, pictures, shelf },
      { index, launch, fromShelf, side, late, stock, page, bounds },
    )
    let isOver = false
    const end = () => {
      if (isOver) return
      isOver = true
      drawing.stop()
      this.isOpening = false
      this.giveWay = nothing
      done()
    }
    const stop = (gently = false) => {
      if (isOver) return
      const { canvas } = renderer
      const clear = () => {
        canvas.style.opacity = ''
        if (canvas.parentElement === host) canvas.remove()
      }
      if (gently && !renderer.lost) {
        this.fade = canvas.animate({ opacity: 0 }, 180)
        this.fade.onfinish = clear
      } else clear()
      end()
    }
    this.giveWay = end
    playOpening(shot, renderer, {
      step: (ms) => {
        // Books the finger only passed over settle back into the row.
        shelf.raised.forEach((value, i) => {
          if (i !== index) shelf.raised[i] = value * Math.exp(-ms / 70)
        })
        shelf.gaze.step(ms, false)
      },
      next: (tick) => drawing.ask(tick),
      covers: (isCovering) => (this.isOpening = isCovering),
      ended: stop,
    })
    return stop
  }
}
