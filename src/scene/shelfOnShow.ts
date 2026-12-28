import type { Place } from '../lib/bricks/pictures'
import { nothing, type Drawing } from './drawing'
import type { Motion, Way } from './gaze'
import type { Shelf } from './shelf'
import { HURRY } from './turn'
import type { View } from './walk'

/** All that a reader can do with the shelves while those are on show, and ask about them. */
export const shelfOnShow = (drawing: Drawing, shelf: Shelf) => {
  const { gallery, gaze, wall } = shelf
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
  }
}
