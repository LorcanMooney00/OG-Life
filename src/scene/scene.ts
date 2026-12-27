import type { Subject } from '../lib/bricks/album'
import type { Pictures, Place } from '../lib/bricks/pictures'
import { heavy } from '../lib/heavy'
import type { Look } from '../lib/notebooks'
import { ALBUM } from './album/artwork'
import type { Stock } from './art'
import { Drawing, nothing } from './drawing'
import type { Gaze, Motion, Way } from './gaze'
import type { LastBoard } from './lastBoard'
import { seesBoth } from './overall'
import { playOpening } from './opening/play'
import { planShot } from './opening/shot'
import { Pictures as Artwork } from './pictures'
import type { Picture, Renderer } from './renderer'
import { Shelf, type ShelfSpots } from './shelf'
import { Pane } from './snow/pane'
import { Snowfall } from './snow/snowfall'
import { HURRY } from './turn'
import type { View } from './walk'
import type { BoardPage } from './wall'

/** How quickly the room takes the place of a page that was open, or of the pictures that
 * the page with the board has of it. */
const COMES = { duration: 170, easing: 'ease-out' }
/** The clock on the shelf goes on. */
const MINUTE = 20_000

/**
 * The room with the bookcase, the whiteboard, and the book that opens, which share one
 * canvas. `shelf`, `wall` and `opening` say what each looks like, and `drawing` draws
 * the room for as long as anything moves in it. This says what happens there.
 */
export class Library {
  readonly renderer: Renderer
  private pictures: Artwork
  private shelf: Shelf
  private snowfall: Snowfall
  private drawing: Drawing
  private fade?: Animation
  /** Set when a book is chosen from the shelf, so it is the one that moves. */
  picked = false
  private isOpening = false
  /** Ends whatever still moves on the canvas, as something else takes its place. */
  private giveWay = nothing
  /** Ends hearing of it when the reader moves the board, or something on it changes. */
  private unfollow = nothing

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
  private begin(isStill = false) {
    const { drawing, giveWay } = this
    this.fade?.cancel()
    this.giveWay = drawing.arrived = nothing
    giveWay()
    drawing.isStill = isStill
    drawing.isLeaving = false
    drawing.target = -1
  }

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
    const { drawing, shelf } = this
    const { gallery, gaze, things, wall } = shelf
    this.begin(!animate)
    if (animate && !isAgain) heavy(page ? 'toShelf' : 'closes', () => this.busy)
    this.picked = false
    if (page && !wall.isHung) {
      wall.rest(1)
      this.hang(page)
    }
    // Whoever turns back halfway to the board does so from there. A shelf that they have
    // made larger or smaller before they turned is as they left it.
    const isLeft =
      isBack ||
      (!!page &&
        !isPicking &&
        gaze.isFree &&
        !gaze.isUsual &&
        // From the corner of the room they go up to the books, or nothing would happen.
        !seesBoth(gaze.overall))
    if (wall.place !== 'between') shelf.raised.fill(0)
    else if (!isLeft) gaze.to([0, 0])
    if (wall.place !== 'between' && !isLeft) gaze.rest()
    drawing.arrival.rest(animate && !isAgain && !page ? 0 : 1)
    gallery.show(pictures)
    things.weather.isStill = !animate
    drawing.placed = () => place(shelf.spots())
    drawing.moved = () => host.style.setProperty('--view', shelf.viewOnPage())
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
      /** Lights up what there are bricks for. */
      glow: (place: Place) => {
        gallery.glow(place)
        drawing.wake()
      },
      /** Builds with all of those. */
      grow: (place: Place) => {
        gallery.grow(place)
        drawing.wake()
      },
      /** Looks somewhere else, which can be anywhere between. */
      look: (way: Way, motion?: Motion) => {
        gaze.to(way, motion)
        drawing.wake()
      },
      /** Where the view is right now, or which of the usual ones is next to it, and where
       * it is going. */
      at: () => gaze.at,
      goal: () => gaze.goal,
      /** For whoever makes the shelf larger or smaller: what is in front of the reader, on
       * the front of the shelves, and from how far away, and to have it like that. */
      hand: {
        /** Whether it was left like that, and not in one of the usual places. */
        isFree: () => gaze.isFree,
        /** Whether they are still on their way from the board. */
        isAway: () => wall.place !== 'books',
        seen: () => shelf.seen(),
        show: (view: View) => {
          shelf.hold(view)
          drawing.wake()
        },
        /** What it is like from one of the usual places, and to go on from there next. */
        from: (at: Way) => shelf.from(at),
        begin: (at: Way) => shelf.hold(shelf.seen(), at),
        /** What they look at, more than at anything else, and the middle of any of that. */
        lookedAt: () => shelf.lookedAt(),
        middleOf: (at: Way) => shelf.middleOf(at),
        /** How far there is to look, as usual and at all, and how small they have it who see
         * the board beside it. */
        sides: () => shelf.sides,
        besideBoard: () => shelf.besideBoard(),
        /** Where that spot of the screen would be for whoever looks straight at them. */
        straight: (spot: [number, number]) =>
          shelf.room ? shelf.straight(spot) : spot,
        /** Moves it right before the next picture, or not. */
        next: (step?: FrameRequestCallback) => drawing.after(step),
        /** Whether that spot is on the board, which one sees beside a small bookcase. */
        isOnBoard: (spot: [number, number]) =>
          !!shelf.room && wall.isOnBoard(shelf.view(), spot),
      },
      whereIs: (x: number, y: number) =>
        shelf.room ? shelf.whereIs(x, y) : undefined,
      /** How far there is to look across, and down to each shelf. */
      reach: () => ({
        across: shelf.room?.across ?? 1,
        down: shelf.room?.rows.map(({ look }) => look) ?? [0, 1, 2],
      }),
      leave: () => {
        drawing.isLeaving = true
        drawing.wake()
      },
      /** Has a turn from the board over with quickly. Says whether there is one. Asked
       * again, it only goes on. */
      hurry: () => {
        if (wall.place !== 'between') return false
        if (wall.left > HURRY) wall.go(0, { pace: HURRY })
        return true
      },
      /** The same, before `done`. */
      land: (done: () => void) => {
        if (wall.place !== 'between') return done()
        wall.go(0, { pace: HURRY })
        drawing.arrived = () => {
          drawing.arrived = nothing
          done()
        }
      },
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

  /** Hangs the board in the room. Says whether that can be drawn already. */
  private hang(page: BoardPage) {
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
