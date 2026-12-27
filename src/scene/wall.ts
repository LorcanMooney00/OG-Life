import { Arrival } from './arrival'
import type { Room } from './bookcase'
import { mix, smooth } from './easing'
import { STRAIGHT_AHEAD, type Aim } from './eyes'
import type { Point } from './geometry'
import { standOf, type LastBoard } from './lastBoard'
import { seesFrom, type Renderer } from './renderer'
import { folded } from './room/fold'
import { planOf, type Pens, type Plan } from './room/plan'
import { isInSight, isOn, isOnBox } from './sight'
import { hungIn, roomMoved, shelfMoved, sizeBeside } from './size'
import { Turn } from './turn'
import {
  atBoard,
  eyesFor,
  poseBetween,
  standing,
  walk,
  type Held,
  type Path,
  type Pose,
  type Standing,
} from './walk'
import { writingAt } from './writing'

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
 * The walls that the bookcase and the whiteboard hang on, and where the reader is. The scene
 * draws the board, and its page, which is the writing on it, goes along for as long as it is
 * open. After that the board hangs there as it was left.
 */
export class Wall extends Turn {
  place: 'books' | 'between' | 'board' = 'books'
  private renderer: Renderer
  private room?: Room
  private page?: BoardPage
  private last?: LastBoard
  private stand?: Stand
  private board?: Standing
  /** How large the bookcase is beside it, and how large it has to be for a board that is as
   * high as this one is now. */
  private growth = new Arrival()
  private due = 0
  /** How much higher its foot still is than that of the board, as a part of how high the
   * bookcase is in front of the books. */
  private lift = new Arrival()
  /** Whether the bookcase fills the screen, so that nobody can tell how large it is. */
  private isWithin = false
  /** Whether any of the room was in the last picture from in front of the books. */
  private isAround = false
  /** Where everything in the room is. */
  plan?: Plan
  /** The way that the reader was on when something came on the board, and how much of
   * that is left, from 1 to 0. */
  private before?: Path
  private fresh = 0
  /** What everything in the room was made for. */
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
  private get size() {
    return this.growth.at
  }
  /** Whether the bookcase still grows after the board, or gets lower after it. */
  get isGrowing() {
    const { due, lift, place, size } = this
    return place === 'board' && (size !== due || lift.at !== 0)
  }

  /** The bookcase on it has another size, or other things stand on it. */
  furnish(room: Room) {
    this.room = room
    this.growth.rest(0)
    // The fairy lights, which shine on the wall as well, may be up or gone by now.
    this.arranged = ''
    this.arrange()
  }
  hang(page: BoardPage) {
    this.page = page
    this.arrange()
  }
  /** Has the board hang there as it was left, while its page isn't open. */
  remember(last?: LastBoard) {
    this.last = last
    if (!this.page) this.arrange()
  }
  /** The page with the board is closed. */
  clear() {
    if (!this.page) return
    const { stage, writing } = this.page
    writing.style.transform = ''
    delete stage.dataset.drawn
    this.page = this.stand = this.board = this.before = undefined
    this.rest(0)
    this.arrange()
  }

  rest(at: number) {
    super.rest(at)
    this.off = Infinity
    this.place = at === 1 ? 'board' : at ? 'between' : 'books'
  }
  go(to: number, how?: Parameters<Turn['go']>[1]) {
    if (this.place !== 'between' && this.at === to) return
    if (this.place === 'board') this.setOff()
    this.place = 'between'
    super.go(to, how)
  }
  /** From here on the board is moved with the room, and by nobody else. The way begins
   * at what the reader sees, also in the middle of a movement. */
  private setOff() {
    const { page } = this
    if (!page) return
    this.place = 'between'
    this.growth.rest(this.size)
    this.lift.rest(this.lift.at)
    page.halt()
    this.refresh()
  }
  step(ms: number) {
    const isOnTheWay = this.place === 'between'
    if (isOnTheWay) this.refresh()
    if (this.isGrowing) {
      this.growth.step(this.due, PULL, ms)
      this.lift.step(0, PULL, ms)
      this.arrange(true)
    }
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
      // The board may have grown on the way.
      this.arrange(true)
    }
    return isMoving || this.isGrowing
  }

  /** Looks where the board is by now. Says whether anything about it has changed. Unless
   * that `isSoft`, the bookcase is as high as goes with it at once. */
  refresh(isSoft = true) {
    const stand = this.page?.stand()
    if (!stand || JSON.stringify(stand) === JSON.stringify(this.stand))
      return false
    this.look(stand, isSoft)
    return true
  }

  /** Puts everything in its place again, as when it gets dark. */
  arrange(isSoft = false) {
    const { last, page, renderer, room } = this
    // A room that this device can't draw is better left out.
    const isThere = room && !renderer.lacksBoard
    const stand = page ? page.stand() : isThere && standOf(room.k, last)
    if (stand) this.look(stand, isSoft)
  }

  private look(stand: Stand, isSoft: boolean) {
    const { room, renderer, board: had, size: was, place } = this
    if (!room) return
    const path = had && this.path()
    const { width, height, eye } = renderer
    const { spot, scale, middle, pens } = stand
    // When a list on the board grows, the bookcase only does so at once while nobody sees
    // both of them. On the way it stays as it is, as the first lists may come then, and so it
    // does for whoever sets off with the room in sight. From in front of a small board one
    // sees it stay where it was, and go after that.
    this.due = sizeBeside(room, spot.height)
    const whole = room.crown - room.foot
    const stays = {
      books: this.isAround,
      between: !this.isWithin,
      board: isSoft && this.isSeen,
    }[place]
    if (!had || !was || !stays) {
      this.growth.rest(this.due)
      this.lift.rest(0)
    } else if (place === 'board')
      this.lift.at += (spot.height - had.height) / whole
    const bookcase = hungIn(room, this.size)
    const higher = this.lift.at * whole
    const board = standing(bookcase, [width, height, eye], stand, higher)
    this.stand = stand
    this.board = board
    const lie = Object.entries(pens).map(([pen, at]) => [pen, board.left + at])
    this.plan = planOf(bookcase, board, Object.fromEntries(lie))
    // Without the page nobody may ever see it, so it waits for that.
    if (this.page) this.make()

    this.fresh = 0
    const screen = [width, height, eye]
    if (this.place === 'board') {
      if (scale === 1) return
      const { page } = board
      const far = page.far / scale
      const y = page.y + (middle - height / 2) * (far - page.far)
      const view = { ...page, y, far }
      this.before = { ...board, page: atBoard(board, view, screen) }
      this.fresh = 1
    } else if (this.place === 'between' && path && had && was) {
      // Whatever comes on the board moves what was written there. Whoever has gone past
      // the bookcase stays in front of that, and before it is the bookcase that stays.
      const hasGrown = had.width !== board.width || had.height !== board.height
      const goes = hasGrown && !this.isSeen
      const [across, up] = (['x', 'y'] as const).map((way) =>
        goes ? board.page[way] - had.page[way] : 0,
      )
      /** From where the bookcase looks the same as before, if that is larger now, or the
       * writing in the same place. */
      const grown = this.size / was
      const again = ({ at: [x, y, z], ...aim }: Pose): Pose => ({
        ...{ ...aim, at: [x * grown, y * grown + up, z * grown + across] },
      })
      this.before = {
        ...{ corner: path.corner * grown, wall: path.wall * grown },
        ...{ middle: again(path.middle), page: again(path.page) },
      }
      this.fresh = 1
    }
  }

  /** Makes everything in the room for how that is by now. */
  private make() {
    const says = JSON.stringify(this.plan)
    if (says === this.arranged) return
    this.arranged = says
    this.renderer.arrange(this.plan!)
  }

  /** The way to the board, which goes over from the one before to that of now. */
  private path(): Path {
    const { before, renderer } = this
    const { width, height, eye } = renderer
    const board = this.board!
    const now: Path = {
      ...board,
      page: atBoard(board, board.page, [width, height, eye]),
    }
    const old = smooth(this.fresh)
    if (!before || !old) return now
    return {
      corner: mix(now.corner, before.corner, old),
      wall: mix(now.wall, before.wall, old),
      middle: poseBetween(now.middle, before.middle, old),
      page: poseBetween(now.page, before.page, old),
    }
  }

  /** How the bookcase is moved for a reader who has turned that far from the shelves:
   * across, up, and back. `gazed` is the same before that, and `aim` how they look then.
   * The renderer is told how they look from there. */
  view(gazed: Point, aim: Aim = STRAIGHT_AHEAD): Point {
    const { at, board, renderer, size } = this
    this.aim(aim)
    if (!at || !board) return gazed
    const { eye } = renderer
    const from = { ...aim, at: eyesFor(roomMoved(gazed, eye, size), eye) }
    const pose = walk(this.path(), from, at)
    this.aim(pose)
    return shelfMoved(eyesFor(pose.at, eye), eye, size)
  }
  private aim({ turned, lens, aside, low }: Aim) {
    Object.assign(this.renderer, { turned, lens, aside, low })
  }

  /** The same for the room around the bookcase, for whoever has any of that in sight. And how
   * far they have to see for all of it to be there. */
  around(moved: Point) {
    const { plan, renderer, room, size } = this
    if (!plan || !room) return
    this.isAround = true
    this.make()
    const { eye } = renderer
    const shift = roomMoved(moved, eye, size)
    const [x, , z] = eyesFor(moved, eye)
    // To the far end of the bookcase.
    const far = Math.hypot(Math.abs(x) + room.wide, z - room.rear)
    return { shift, until: seesFrom(far / eye) }
  }

  /** Whether that spot of the screen is on the bookcase, for whoever sees it beside the
   * board and has it moved like that. */
  isOnBookcase(moved: Point, spot: [number, number]) {
    const { place, renderer, room, size } = this
    if (!room || place === 'books') return false
    const around = this.around(moved)
    if (!around) return false
    return isOn(renderer, hungIn(room, size), around.shift, spot)
  }

  /** The board, as a box that goes from one of its corners to another. */
  private box({ board, wall, corner }: Plan): [Point, Point] {
    const at = (across: number, up: number, back: number) =>
      folded({ corner, wall }, 'board', [across, up, back])
    return [
      at(board.left, board.foot, wall),
      at(board.right, board.top, board.front),
    ]
  }
  /** Whether that spot is on the board, for whoever sees that from in front of a small
   * bookcase and has it moved like that. */
  isOnBoard(moved: Point, spot: [number, number]) {
    const { isAround, place, plan, renderer, size } = this
    if (!plan || !isAround || place !== 'books') return false
    const shift = roomMoved(moved, renderer.eye, size)
    return isOnBox(renderer, ...this.box(plan), shift, spot)
  }

  /**
   * Moves the writing to where the board is, with the bookcase moved like that. Says
   * whether any of that is in sight.
   */
  follow(moved: Point) {
    this.isAround = false
    const { page, place, plan, stand, board, renderer, room, size } = this
    if (!page || !stand || !board || !room || !plan) return true
    const { width, height, eye } = renderer
    const shift = roomMoved(moved, eye, size)
    const [from, to] = this.box(plan).map(
      (at) => at.map((n, i) => n + shift[i]) as Point,
    )
    // From in front of a small bookcase one sees the near end of the board as well.
    const isBeside = place === 'books' && isInSight(renderer, from, to)
    const drawn = isBeside ? 'beside' : place
    const { dataset } = page.stage
    if (dataset.drawn !== drawn) dataset.drawn = drawn
    const { off, moves } = writingAt(renderer, shift, board, stand)
    this.off = off
    page.writing.style.transform = isBeside || place === 'between' ? moves : ''
    const hung = hungIn(room, size)
    const isThere = (left: number) =>
      isOn(renderer, hung, shift, [left, height / 2])
    this.isWithin = isThere(0) && isThere(width)
    const { wide, foot, crown, rear, ahead } = hung
    const [x, y, z] = shift
    return (this.isSeen = isInSight(
      renderer,
      [x - wide, y + foot, z + rear],
      [x + wide, y + crown, z + ahead],
    ))
  }
}
