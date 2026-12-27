import { Arrival } from './arrival'
import type { Room } from './bookcase'
import { mix, smooth } from './easing'
import type { Point } from './geometry'
import { seesFrom, type Renderer } from './renderer'
import { planOf, type Pens, type Plan } from './room/plan'
import { hungIn, roomMoved, shelfMoved, sizeBeside } from './size'
import { STRAIGHT, Turn } from './turn'
import {
  eyesFor,
  movedFor,
  standing,
  viewAt,
  viewBetween,
  walk,
  type Held,
  type Path,
  type Standing,
  type View,
} from './walk'

/** How the reader has the board on the screen, in front of it. Where it is and how large is
 * without the step back. */
export type Stand = Held & {
  /** How much smaller all of it is for a reader who has stepped back a little, and how
   * far down the middle is that it gets smaller towards. A keyboard moves that up. */
  scale: number
  middle: number
  /** How far from its left edge each pen lies. */
  pens: Pens
}

/** The page with the whiteboard, as far as the scene has to do with it. */
export type BoardPage = {
  /** What all of it is in, and the canvas under it. */
  stage: HTMLElement
  /** What is written on the board, which is moved as a whole. */
  writing: HTMLElement
  /** Waits until one can see the pictures that there are of it until it is drawn. */
  shown: () => Promise<void>
  /** Where the board is right now, for as long as it is there. */
  stand: () => Stand | undefined
  /** Has it stand still, as large as ever. */
  halt: () => void
  /** Tells of each picture in which the reader has moved it, until that is called. */
  follow: (moved: () => void) => () => void
}

/** How long the reader takes to turn to a board that has grown on the way. */
const EASES = 450
/** How hard the bookcase is pulled after it, to be high enough in about the same time. */
const PULL = 14
/** A few pixels are no other line. */
const CLOSE = 4

/**
 * The wall that the bookcase and the whiteboard hang on, and where the reader is. The
 * board is there for as long as its page is open. The scene draws it, and the page,
 * which is the writing on it, goes along.
 */
export class Wall extends Turn {
  place: 'books' | 'between' | 'board' = 'books'
  private renderer: Renderer
  private room?: Room
  private page?: BoardPage
  private stand?: Stand
  private board?: Standing
  /** How large the bookcase is beside it. */
  private size = 0
  /** Whether the bookcase fills the screen, so that nobody can tell how large it is. */
  private isWithin = false
  /** Whether it still grows after a board that has grown on the way there. */
  private isGrowing = false
  private growth = new Arrival()
  /** Where everything in the room is, while the board is there. */
  plan?: Plan
  /** The way that the reader was on when something came on the board, and how much of
   * that is left, from 1 to 0. */
  private before?: Path
  private fresh = 0
  /** What the room was arranged for. */
  private arranged = ''
  private isSeen = true
  /** How far the writing is from its place at the most, in pixels. */
  private off = 0

  constructor(renderer: Renderer) {
    super()
    this.renderer = renderer
  }

  get isHung() {
    return !!this.page
  }
  /** Whether the reader is still on the way to the board, so that a finger would lift
   * from another line than it pressed. */
  get isComing() {
    return this.place === 'between' && !!this.goal && this.off >= CLOSE
  }

  /** The bookcase on it has another size, or other things stand on it. */
  furnish(room: Room) {
    this.room = room
    this.size = 0
    this.isGrowing = false
    // The fairy lights, which shine on the wall as well, may be up or gone by now.
    this.arranged = ''
    this.arrange()
  }
  hang(page: BoardPage) {
    this.page = page
    this.arrange()
  }
  /** The page with the board is closed. */
  clear() {
    if (!this.page) return
    const { stage, writing } = this.page
    writing.style.transform = ''
    delete stage.dataset.drawn
    this.page = this.stand = this.board = this.before = undefined
    this.plan = undefined
    this.arranged = ''
    this.rest(0)
  }

  rest(at: number) {
    super.rest(at)
    this.isGrowing = false
    this.off = Infinity
    this.place = at === 1 ? 'board' : at ? 'between' : 'books'
  }
  go(to: number, how?: Parameters<Turn['go']>[1]) {
    if (this.place !== 'between' && this.at === to) return
    if (this.place === 'board') this.setOff()
    this.place = 'between'
    super.go(to, how ?? { pace: this.board?.straight ? STRAIGHT : undefined })
  }
  /** From here on the board is moved with the room, and by nobody else. The way begins
   * at what the reader sees, also in the middle of a movement. */
  private setOff() {
    const { page } = this
    if (!page) return
    this.place = 'between'
    this.isGrowing = false
    page.halt()
    this.refresh()
  }
  step(ms: number) {
    const isOnTheWay = this.place === 'between'
    if (isOnTheWay) this.refresh()
    if (this.isGrowing) this.grow(ms)
    const { left, fresh } = this
    const isMoving = super.step(ms)
    // It is all made up for when the reader gets there, or sooner.
    const made = Math.min(
      (fresh * this.left) / left,
      fresh - (left - this.left) / EASES,
    )
    // In front of the board only the page knows how far the reader has stepped back.
    const stays = this.place === 'board' ? fresh : 0
    this.fresh = isMoving ? Math.max(0, made) : stays
    if (!isMoving && isOnTheWay) {
      this.rest(this.at)
      // The board may have grown on the way. From in front of a small one the reader sees
      // both of them, and the bookcase must not jump.
      this.growth.rest(this.size)
      if (this.place === 'board' && this.isSeen) this.grow(0)
      else this.arrange()
    }
    return isMoving || this.isGrowing
  }
  private grow(ms: number) {
    const { growth, room, size, stand } = this
    const due = room && stand ? sizeBeside(room, stand.spot.height) : size
    this.isGrowing = growth.step(due, PULL, ms)
    this.size = growth.at
    this.arrange()
  }

  /** Looks where the board is by now. Says whether anything about it has changed. */
  refresh() {
    const stand = this.page?.stand()
    if (!stand || JSON.stringify(stand) === JSON.stringify(this.stand))
      return false
    this.look(stand)
    return true
  }

  /** Puts everything in its place again, as when it gets dark. */
  arrange() {
    const stand = this.page?.stand()
    if (stand) this.look(stand)
  }

  private look(stand: Stand) {
    const { room, renderer, board: had, size: was } = this
    if (!room) return
    const path = had && this.path()
    const { width, height, eye } = renderer
    const { spot, scale, middle, pens } = stand
    // When a list on the board grows, the bookcase only grows with it while nobody sees
    // both of them. The first lists may come when the reader is already on the way.
    const stays = this.place === 'between' ? !this.isWithin : this.isGrowing
    if (!was || !stays) this.size = sizeBeside(room, spot.height)
    const bookcase = hungIn(room, this.size)
    const board = standing(bookcase, [width, height, eye], stand)
    this.stand = stand
    this.board = board
    const lie = Object.entries(pens).map(([pen, at]) => [pen, board.left + at])
    this.plan = planOf(bookcase, board, Object.fromEntries(lie))
    const says = JSON.stringify(this.plan)
    if (says !== this.arranged) {
      this.arranged = says
      renderer.arrange(this.plan)
    }

    this.fresh = 0
    if (this.place === 'board') {
      if (scale === 1) return
      const { page } = board
      const far = page.far / scale
      const y = page.y + (middle - height / 2) * (far - page.far)
      this.before = { ...board, page: { ...page, y, far } }
      this.fresh = 1
    } else if (this.place === 'between' && path && had && was) {
      // Whatever comes on the board moves what was written there. Whoever has gone past
      // the bookcase stays in front of that, and before it is the bookcase that stays.
      const hasGrown = had.width !== board.width || had.height !== board.height
      const goes = hasGrown && !this.isSeen
      const along = (view: View) => ({
        x: view.x + (goes ? board.page.x - had.page.x : 0),
        y: view.y + (goes ? board.page.y - had.page.y : 0),
        far: view.far,
      })
      /** From where the bookcase looks the same as before, now that it is larger. */
      const again = (view: View) => {
        const moved = shelfMoved(movedFor(view, had.plane, eye), eye, was)
        return viewAt(roomMoved(moved, eye, this.size), board.plane, eye)
      }
      this.before = {
        plane: board.plane,
        room: again(path.room),
        whole: along(path.whole),
        page: along(path.page),
        straight: path.straight,
      }
      this.fresh = 1
    }
  }

  /** The way to the board, which goes over from the one before to that of now. */
  private path(): Path {
    const { board, before } = this
    const old = smooth(this.fresh)
    if (!before || !old) return board!
    const { room, whole, page, plane, straight } = board!
    return {
      plane,
      room: viewBetween(room, before.room, old),
      whole: viewBetween(whole, before.whole, old),
      page: viewBetween(page, before.page, old),
      straight: mix(straight, before.straight, old),
    }
  }

  /** How the bookcase is moved for a reader who has turned that far from the shelves:
   * across, up, and back. `gazed` is the same before that. The renderer is told how far
   * they look down from the height of their eyes. */
  view(gazed: Point): Point {
    const { at, board, renderer, size } = this
    renderer.low = 0
    if (!at || !board) return gazed
    const { eye, height } = renderer
    const { plane, floor } = board
    const from = viewAt(roomMoved(gazed, eye, size), plane, eye)
    const seen = walk(this.path(), from, at)
    const y = eyesFor(seen, floor, height)
    renderer.low = (y - seen.y) / seen.far
    return shelfMoved(movedFor({ ...seen, y }, plane, eye), eye, size)
  }

  /** The same for the room around the bookcase, unless none of that is in sight, as from
   * in front of the books. And how far they have to see for all of it to be there. */
  around(moved: Point) {
    const { place, renderer, room, size } = this
    if (!this.isHung || !room || place === 'books') return
    const { eye } = renderer
    const shift = roomMoved(moved, eye, size)
    return { shift, until: seesFrom((eye - moved[2] - room.rear) / eye) }
  }

  /**
   * Moves the writing to where the board is, with the bookcase moved like that. Says
   * whether any of this is in sight.
   */
  follow(moved: Point) {
    const { page, stand, board, room, size } = this
    if (!page || !stand || !board || !room) return true
    const { width, height, eye, low } = this.renderer
    const { x, y, far } = viewAt(roomMoved(moved, eye, size), board.plane, eye)
    const { spot, zoom } = stand
    const across = (board.left - x) / far + width / 2 - spot.left
    const down = (y - board.top) / far + height / 2 - low - spot.top
    /** How large it is there, of what it is in front of it. */
    const large = 1 / far / zoom
    this.off =
      Math.abs(across) +
      Math.abs(down) +
      Math.abs(1 - large) * Math.max(width, height)
    const { dataset } = page.stage
    if (dataset.drawn !== this.place) dataset.drawn = this.place
    page.writing.style.transform =
      this.place === 'between'
        ? // All of the page around it is as large as the reader has it already.
          `translate(${across / zoom}px, ${down / zoom}px) scale(${large})`
        : ''
    // From in front of the board, the last one sees of it is its far edge.
    const edge = ((room.end + moved[0]) * eye) / (eye - moved[2] - room.rear)
    this.isWithin = edge > width / 2
    return (this.isSeen = edge > -width / 2)
  }
}
