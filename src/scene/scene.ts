import type { Subject } from '../lib/bricks/album'
import type { Pictures, Place } from '../lib/bricks/pictures'
import type { Look } from '../lib/notebooks'
import { ALBUM } from './album/artwork'
import type { Stock } from './art'
import { clamp } from './easing'
import type { Motion, Way } from './gaze'
import { paintMoment } from './opening/moment'
import { planShot } from './opening/shot'
import { PACE } from './opening/timeline'
import { Pictures as Artwork } from './pictures'
import type { Picture, Renderer } from './renderer'
import { Pane } from './snow/pane'
import { Snowfall } from './snow/snowfall'
import { Shelf, type ShelfSpots } from './shelf'
import { HURRY } from './turn'

/** How long the shelf is on show when the app starts on the board beside it. */
const SHOWN_FIRST = 480
/** How quickly the shelf takes the place of a page that was open. */
const PUT_BACK = 170

/**
 * The bookcase and the book that opens, which share one canvas. `shelf` and
 * `opening` say what each looks like. This moves them from frame to frame.
 */
export class Library {
  readonly renderer: Renderer
  private pictures: Artwork
  private shelf: Shelf
  private snowfall: Snowfall
  private target = -1
  /** How far the shelf has arrived, from 0 to 1, and how fast it is moving. */
  private shown = 0
  private speed = 0
  /** The next frame, whichever of the two asked for it. */
  private frame = 0
  private vanish?: Animation
  /** Set when a book is chosen from the shelf, so it is the one that moves. */
  picked = false
  /** Whether an opening book still hides the page beneath it. */
  covering = false
  private still = false
  /** Ends whatever still moves on the canvas, as the shelf takes its place. */
  private giveWay = () => {}
  /** Tidies up after a turn that something else comes in between of, also when it
   * was only being hurried to its end. */
  private leaveTurn = () => {}

  constructor(look: Look, renderer: Renderer, wood: Picture, grain: Picture) {
    this.renderer = renderer
    this.pictures = new Artwork(look, renderer, wood, grain)
    this.shelf = new Shelf(renderer, this.pictures)
    const { things } = this.shelf
    this.snowfall = new Snowfall(
      this.shelf,
      (lost) => new Pane(renderer, things.flakes!, lost),
    )
  }

  dress(look: Look) {
    this.pictures.dress(look)
  }

  /** The week that is on the cover of the album. */
  dressAlbum(subject?: Subject) {
    this.pictures.album.show(subject)
  }

  /** Whether anything is moving, so that a photo had better wait. */
  get busy() {
    return !!this.frame || this.vanish?.playState === 'running'
  }

  /** Takes a photo for the album. Only while nothing is moving. */
  photo(subject: Subject) {
    const photo = this.pictures.photos.take(subject)
    // It was taken on the canvas that the shelf may be on.
    this.wake()
    return photo
  }

  private mount(host: HTMLElement) {
    const { canvas } = this.renderer
    this.snowfall.stop()
    this.vanish?.cancel()
    if (canvas.parentElement !== host) host.prepend(canvas)
    canvas.style.opacity = ''
    const { width, height } = host.getBoundingClientRect()
    if (!width || !height) return false
    const { room } = this.shelf
    const { renderer } = this
    const isSize = width === renderer.width && height === renderer.height
    if (!room || !isSize || this.shelf.things.isOld) {
      renderer.resize(width, height)
      this.shelf.build()
    }
    return true
  }

  /** Lets the board go along with the shelves, from wherever the reader is. */
  private hang(board: HTMLElement) {
    const { canvas, width, height, eye } = this.renderer
    const { wall, room } = this.shelf
    const show = () => this.shelf.paint(this.shown)
    wall.hang(board, canvas, room!, [width, height, eye], show, (plan) => {
      for (const painter of this.renderer.painters) painter.arrange(plan)
    })
  }

  /** Shows the bookcase and keeps it drawn until the returned function runs. */
  showShelf(
    host: HTMLElement,
    animate: boolean,
    pictures: Pictures,
    place: (spots: ShelfSpots) => void,
    /** The board beside it, if that is where the reader turns from. */
    board?: HTMLElement | null,
    /** How large that is, if the reader has stepped back from it a little. */
    scale = 1,
  ) {
    cancelAnimationFrame(this.frame)
    const { gaze, gallery, wall } = this.shelf
    /** Whoever turns back halfway to the board does so from there. */
    const isBack = !!board && wall.isHung
    this.giveWay()
    this.leaveTurn()
    this.still = !animate
    this.target = -1
    if (isBack) gaze.to([0, 0])
    else {
      this.shelf.raised.fill(0)
      gaze.rest()
      wall.leave()
      wall.rest(board ? 1 : 0, scale)
    }
    if (board) wall.go(0)
    let landed = () => {}
    gallery.show(pictures)
    this.picked = false
    this.shown = animate && !board ? 0 : 1
    this.speed = 0
    this.shelf.things.weather.isStill = !animate
    let leaving = false
    let last = 0
    const paint = () => {
      this.snowfall.stop()
      this.shelf.paint(this.shown)
      // What there is to press goes along.
      host.style.setProperty('--view', this.shelf.viewOnPage())
    }
    const tick = (now: number) => {
      const took = last ? now - last : 16
      const step = Math.min(40, took)
      if (last) this.renderer.pace(took)
      last = now
      let moving = this.approach(Number(!leaving), leaving ? 14 : 10.5, step)
      this.shelf.raised.forEach((value, i) => {
        const goal = Number(i === this.target)
        const next = this.still
          ? goal
          : value + (goal - value) * (1 - Math.exp(-step / 70))
        this.shelf.raised[i] = Math.abs(goal - next) < 0.004 ? goal : next
        moving ||= this.shelf.raised[i] !== goal
      })
      moving = gallery.step(this.still ? Infinity : step) || moving
      moving = gaze.step(step, this.still) || moving
      const isThere = wall.isHung && !wall.step(took)
      moving ||= wall.isHung
      if (isThere) wall.leave()
      // Whatever is out of sight is made once nothing moves, one at a time. A photo
      // is taken on the same canvas, so the shelf is painted after that.
      if (!moving && this.shelf.prepare()) {
        moving = true
        last = 0
      }
      paint()
      if (isThere) landed()
      if (moving) this.frame = requestAnimationFrame(tick)
      else {
        last = this.frame = 0
        if (!leaving) this.snowfall.start()
      }
    }
    this.wake = () => {
      if (!this.frame) this.frame = requestAnimationFrame(tick)
    }
    /** The size that it is arranged for. */
    let known = ''
    const arrange = () => {
      if (!this.mount(host)) return
      known = this.renderer.width + ',' + this.renderer.height
      if (board && wall.at) this.hang(board)
      place(this.shelf.spots())
      paint()
      this.wake()
    }
    this.frame = 0
    arrange()
    // It begins with the size that is known already, and all of the page would be
    // measured again for that.
    const watch = new ResizeObserver(([{ contentRect }]) => {
      const { width, height } = contentRect
      if (width + ',' + height !== known) arrange()
    })
    // The clock goes on while nobody touches the shelf, and so does the year.
    const minute = setInterval(
      () => (this.shelf.things.isOld ? arrange() : this.wake()),
      20_000,
    )
    watch.observe(host)
    return {
      /** Shows how far the pictures are now. */
      show: (pictures: Pictures) => {
        gallery.show(pictures)
        this.wake()
      },
      /** Lights up what there are bricks for. */
      glow: (place: Place) => {
        gallery.glow(place)
        this.wake()
      },
      /** Builds with all of those. */
      grow: (place: Place) => {
        gallery.grow(place)
        this.wake()
      },
      /** Looks somewhere else, which can be anywhere between. */
      look: (way: Way, motion?: Motion) => {
        gaze.to(way, motion)
        this.wake()
      },
      /** Where the view is right now. */
      at: () => gaze.at,
      whereIs: (x: number, y: number) =>
        this.shelf.room ? this.shelf.whereIs(x, y) : undefined,
      /** How far there is to look across, and down to each shelf. */
      reach: () => ({
        across: this.shelf.room?.across ?? 1,
        down: this.shelf.room?.rows.map(({ look }) => look) ?? [0, 1, 2],
      }),
      leave: () => {
        leaving = true
        this.wake()
      },
      /** Has a turn from the board over with quickly. Says whether there is one. */
      hurry: () => {
        if (wall.isHung) wall.go(0, HURRY)
        return wall.isHung
      },
      /** The same, before `done`. */
      land: (done: () => void) => {
        if (!wall.isHung) return done()
        wall.go(0, HURRY)
        landed = done
      },
      stop: () => {
        this.snowfall.close()
        wall.leave()
        watch.disconnect()
        clearInterval(minute)
        cancelAnimationFrame(this.frame)
        this.frame = 0
        this.wake = () => {}
        if (this.renderer.canvas.parentElement === host)
          this.renderer.canvas.remove()
      },
    }
  }
  private wake = () => {}

  /** A spring keeps its speed when it is turned back, so it never jumps. */
  private approach(goal: number, pull: number, step: number) {
    const t = step / 1000
    const away = this.shown - goal
    const push = (this.speed + pull * away) * t
    const ease = Math.exp(-pull * t)
    this.shown = goal + (away + push) * ease
    this.speed = (this.speed - pull * push) * ease
    if (Math.abs(this.shown - goal) > 0.001 || Math.abs(this.speed) > 0.01)
      return true
    this.shown = goal
    this.speed = 0
    return false
  }

  lift(index: number) {
    this.target = index
    this.wake()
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
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.leaveTurn()
    this.shelf.wall.leave()
    this.shelf.wall.rest(0)
    const fromShelf = this.picked || launch
    // A book can be chosen before the shelf has quite arrived.
    const late = this.picked ? 1 - this.shown : 0
    const home: Way = index === ALBUM ? [0, 2] : [0, 0]
    // Off the shelf it goes from wherever the reader was looking.
    if (this.picked) this.shelf.gaze.to(home)
    else {
      this.shelf.raised.fill(0)
      this.shelf.gaze.rest(home)
    }
    this.picked = false
    const bounds = host.getBoundingClientRect()
    if (!this.mount(host) || !page.width || !page.height) {
      done()
      return () => {}
    }
    const { renderer, pictures, shelf } = this
    const shot = planShot(
      { renderer, pictures, shelf },
      { index, launch, fromShelf, side, late, stock, page, bounds },
    )
    const { last, turning, end, fade } = shot.times
    const paint = (t: number) => {
      this.covering = t < last + turning * 0.3
      paintMoment(shot, t)
      renderer.canvas.style.opacity = String(1 - clamp((t - end) / fade))
    }

    let elapsed = 0
    let before = 0
    let over = false
    const stop = (gently = false) => {
      if (over) return
      over = true
      cancelAnimationFrame(this.frame)
      this.frame = 0
      this.covering = false
      const { canvas } = renderer
      const clear = () => {
        canvas.style.opacity = ''
        if (canvas.parentElement === host) canvas.remove()
      }
      if (gently && !renderer.lost) {
        this.vanish = canvas.animate({ opacity: 0 }, 180)
        this.vanish.onfinish = clear
      } else clear()
      done()
    }
    this.giveWay = () => {
      if (over) return
      over = true
      this.covering = false
      done()
    }
    const tick = (now: number) => {
      // A long frame while a page loads should not skip part of the turn.
      if (before) {
        const step = Math.min(40, now - before)
        elapsed += step / PACE
        // Books the finger only passed over settle back into the row.
        shelf.raised.forEach((value, i) => {
          if (i !== index) shelf.raised[i] = value * Math.exp(-step / 70)
        })
        shelf.gaze.step(step, false)
        renderer.pace(now - before)
      }
      before = now
      if (elapsed >= end + fade || renderer.lost) return stop()
      paint(elapsed)
      this.frame = requestAnimationFrame(tick)
    }
    paint(0)
    this.frame = requestAnimationFrame(tick)
    return stop
  }

  /** From the books to the board that stands beside them, which is the `page`. */
  turnToBoard(
    host: HTMLElement,
    page: HTMLElement,
    { launch, again }: { launch: boolean; again: boolean },
    done: () => void,
  ) {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.leaveTurn()
    const { renderer, shelf } = this
    const { wall } = shelf
    const isSeen = this.picked || launch || again
    if (!this.picked && !again) {
      shelf.raised.fill(0)
      shelf.gaze.rest()
      this.shown = 1
    }
    // The shelf can be closed again before the reader has quite turned to it.
    if (!again) wall.rest(0)
    this.picked = false
    if (!this.mount(host)) {
      done()
      return () => {}
    }
    this.hang(page)
    // On a screen of another size nothing would be in its place any more.
    const watch = new ResizeObserver(() => {
      const { width, height } = host.getBoundingClientRect()
      if (width !== renderer.width || height !== renderer.height)
        if (over) end()
        else stop()
    })

    let elapsed = 0
    let before = 0
    let over = false
    /** At the start of the app the books are seen for a moment first. */
    let waits = launch
    const paint = () => {
      shelf.paint(this.shown)
      // Until it stands still, a finger would lift from another line than it pressed.
      this.covering = !wall.isThere
      const there = isSeen ? 1 : clamp(elapsed / PUT_BACK)
      renderer.canvas.style.opacity = String(there)
      host.toggleAttribute('data-put-back', there < 1)
    }
    /** Leaves nothing of the turn behind but the canvas. */
    const tidy = () => {
      this.covering = false
      watch.disconnect()
      wall.leave()
      host.removeAttribute('data-put-back')
      this.leaveTurn = () => {}
    }
    this.leaveTurn = tidy
    const end = () => {
      cancelAnimationFrame(this.frame)
      this.frame = 0
      tidy()
      renderer.canvas.style.opacity = ''
      if (renderer.canvas.parentElement === host) renderer.canvas.remove()
    }
    const stop = (gently = false) => {
      if (over) return
      over = true
      if (gently && !renderer.lost) wall.go(1, HURRY)
      else end()
      done()
    }
    this.giveWay = () => {
      if (over) return
      over = true
      done()
    }
    const tick = (now: number) => {
      const took = before ? now - before : 0
      const step = Math.min(40, took)
      if (before) renderer.pace(took)
      before = now
      elapsed += waits ? took : step
      this.approach(1, 10.5, step)
      shelf.raised.forEach((value, i) => {
        shelf.raised[i] = value * Math.exp(-step / 70)
      })
      let isThere = false
      if (waits && !over) {
        // Whatever comes into sight on the way is made before anything moves, and
        // several at once when a picture took long, or time would be up too soon.
        for (let ms = took; ms >= 0 && shelf.prepare(); ms -= 25);
        waits = elapsed < SHOWN_FIRST
        if (!waits) wall.go(1)
      } else isThere = !wall.step(took) && wall.at === 1
      if (isThere || renderer.lost) return over ? end() : stop()
      paint()
      this.frame = requestAnimationFrame(tick)
    }
    if (!launch) wall.go(1)
    paint()
    watch.observe(host)
    this.frame = requestAnimationFrame(tick)
    return stop
  }
}
