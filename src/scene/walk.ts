import { clamp, mix, smooth } from './easing'
import type { Point } from './geometry'
import type { Hung } from './size'

/** Where the board is on the screen for a reader who stands in front of it, and how large
 * it is for one who stands right before it. */
export type Spot = Record<'left' | 'top' | 'width' | 'height', number>
/** How the reader has it. */
export type Held = {
  spot: Spot
  /** How many times as large as that they have it. */
  zoom: number
  /** How far over the rail on the wall it ends. */
  above: number
}

/** What is in the middle of the view, and from how far away it is seen. At 1 the
 * reader is as close to the board as to the page, so a pixel of that is one there. */
export type View = { x: number; y: number; far: number }

/** From the bookcase to the frame of the board. The shadow of the first ends before the
 * second, so that all the writing is in clear light. */
export const APART = 240
/** How far the front of the board is from the wall. */
export const HUNG = 30
/** How high the rail on the wall is. Bookcase and board end at the same height over that,
 * the board at the height of the eyes, and a longer one goes further up. */
const RAIL = 560
/** From furthest away the reader sees the room: all of the bookcase, with so much of
 * the wall beside and over it, as a part of the shorter side of the screen. It takes up
 * this part of the width at the most, for its shadow and where the board begins. */
const EDGE = 0.05
const TAKES = 0.85
/** They go further back than that for the board beside it, until all of both is in the
 * picture, or up to this many times as far. */
const FURTHER = 1.7
/** Under it is some of the floor. On a tall screen that begins so far down, and there is
 * more of the wall over the bookcase instead. */
const GROUND = 160
const LOW = 0.84
/** Their eyes are never closer to the level of the floor than this, as a part of the height
 * of all that they see. From where they see the room they are always a little higher. */
const LEVEL = 0.32
/** What is left around the board from there, as it has something at its ends. */
const AROUND = 84
/** The tab at the foot of the screen, which stays. */
const TAB = 74
/** On the way along the wall the reader comes closer to it, as far as that still
 * shows all of the board, but not by more than this. */
const NEARER = 0.7
/** The parts of the way, by how far the reader has turned. They step back until they
 * see the room, which is where the app starts, stay for a moment, go along the wall,
 * and step up to the board. The first is the longest, as they come from so close. */
export const BACK = 0.56
const OVER = [0.57, 0.94]
const UP = 0.79
/** They step up sooner the larger they have the board, by so much of what they come closer
 * than usual. */
const SOONER = 0.16
/** Whoever has it so small that they stand almost as far back as from where they would see
 * the room, or by this part of that, sees the room already and goes straight on. */
const ROOMY = 0.7

/** Sets off as fast as the turn does, goes on evenly and comes to rest slowly. The turn
 * begins with the square of the time, so the root of that goes by the clock. */
const evenly = (t: number) => clamp(t) * (3 - 2 * Math.sqrt(clamp(t)))
/** The same, but it also sets off like that from the other end. */
const bothWays = (t: number) => (evenly(t) + 1 - evenly(1 - t)) / 2

/** How much of the step back is done. By then the reader looks at no shelf any more,
 * but at the bookcase. */
export const along = (turned: number) => evenly(turned / BACK)

export const viewBetween = (a: View, b: View, part: number): View => ({
  x: mix(a.x, b.x, part),
  y: mix(a.y, b.y, part),
  far: mix(a.far, b.far, part),
})

/** How the view changes from one to another, once that part of the way is done. Each step
 * takes the same part of what is left, or the last ones would seem larger than the first,
 * and it goes straight to what is in the middle then. */
function changed(a: View, b: View, part: number) {
  const ratio = b.far / a.far
  const grown = ratio ** part
  const gone = Math.abs(ratio - 1) < 0.01 ? part : (grown - 1) / (ratio - 1)
  return { x: (b.x - a.x) * gone, y: (b.y - a.y) * gone, grown }
}
function onWay(a: View, b: View, part: number): View {
  const { x, y, grown } = changed(a, b, part)
  return { x: a.x + x, y: a.y + y, far: a.far * grown }
}

/** Where the board hangs beside the bookcase, and from where both are looked at. That may
 * still have its foot so much `higher` than the board, or lower. */
export function standing(
  { k, end, wide, crown, foot, ahead, rear }: Hung,
  [width, height, eye]: number[],
  { spot, zoom, above }: Held,
  higher = 0,
) {
  const plane = rear + HUNG * k
  const left = end + APART * k
  const level = foot - higher
  const top = level + spot.height
  const rail = level - above
  const floor = rail - RAIL * k
  /** Whoever has it half as large stands twice as far away. */
  const back = 1 / zoom
  const page = {
    x: left + (width / 2) * back - spot.left * back,
    y: top + spot.top * back - (height / 2) * back,
    far: back,
  }

  const edge = EDGE * Math.min(width, height)
  const [across, high] = [width / 2 - edge, height / 2 - edge]
  const ground = floor - GROUND * k
  // The crown is so much closer to the reader than the board, and looks larger for it.
  const closer = (ahead - plane) / eye
  const least = Math.max(
    (2 * wide) / (width * TAKES) + closer,
    (crown - ground + high * closer) / (height - edge),
  )
  const both = ((wide + left + spot.width) / across + closer) / 2
  const away = Math.max(least, Math.min(both, least * FURTHER))
  /** What is in the middle when the floor begins that far down, or it would be higher. */
  const calm = (far: number) => floor + (LOW - 0.5) * height * far
  const room = {
    // All of it in the middle, or as much as there is room for beside the bookcase.
    x: Math.min(
      across * (away - closer) - wide,
      (left + spot.width - wide) / 2,
    ),
    y: Math.max(crown - high * (away - closer), calm(away)),
    far: away,
  }

  const far = Math.min(
    room.far,
    Math.max(
      room.far * NEARER,
      (spot.width + 2 * AROUND) / width,
      (spot.height + 2 * AROUND) / (height - TAB),
      // To a small one that could be no step at all, or one back, so it is halfway there.
      zoom < 1 ? Math.sqrt(room.far * back) : 0,
    ),
  )
  // A board that is too wide for the screen even then is seen from in front of where
  // the reader steps up to it, or as close to that as it goes without its end.
  const half = (width / 2) * far
  const [from, to] = [
    left - AROUND + half,
    left + spot.width + AROUND - half,
  ].sort((a, b) => a - b)
  const up = (height / 2) * far
  const whole = {
    x: Math.max(from, Math.min(to, page.x)),
    // Halfway to the height of the board, if all of it is over the tab then.
    y: Math.min(
      top - spot.height - AROUND + up - TAB * far,
      Math.max(
        top + AROUND - up,
        calm(far),
        (room.y + top - spot.height / 2) / 2,
      ),
    ),
    far,
  }
  return {
    ...{ left, top, floor, rail, plane },
    ...{ width: spot.width, height: spot.height },
    /** The bookcase on its wall, and the beginning of the board. */
    room,
    /** All of the board, or as much of it as there is room for. */
    whole,
    /** The page, once the reader stands in front of it. */
    page,
    /** 1 if they go straight there, and don't stop at the others first. */
    straight: Number(zoom < 1 && back > ROOMY * room.far),
  }
}
export type Standing = ReturnType<typeof standing>
/** What the way there depends on. */
export type Path = Pick<
  Standing,
  'room' | 'whole' | 'page' | 'plane' | 'straight'
>

/** How high up the eyes of the reader are. They are as high as what is in the middle of the
 * view, but whoever looks down at the floor doesn't go down there with their head. */
export const eyesFor = ({ y, far }: View, floor: number, height: number) =>
  Math.max(y, floor + LEVEL * height * far)

/** What one sees while everything is moved like that, and the other way round. */
export const viewAt = ([x, y, z]: Point, plane: number, eye: number): View => ({
  ...{ x: -x, y: -y },
  far: (eye - z - plane) / eye,
})
export const movedFor = ({ x, y, far }: View, plane: number, eye: number) =>
  [-x, -y, eye - plane - eye * far] as Point

/**
 * What somebody sees who has `turned` that part of the way from the books to the
 * board, and who saw `from` before that.
 */
export function walk(
  { room, whole, page, straight }: Omit<Path, 'plane'>,
  from: View,
  turned: number,
): View {
  const t = clamp(turned)
  const up = UP - SOONER * Math.max(0, 1 - page.far)
  const parts = [
    along(t),
    smooth(clamp((t - OVER[0]) / (OVER[1] - OVER[0]))),
    1 - evenly((1 - t) / (1 - up)),
  ]
  const views = [from, room, whole, page]
  const seen = { ...from }
  parts.forEach((part, i) => {
    const { x, y, grown } = changed(views[i], views[i + 1], part)
    seen.far *= grown
    seen.x += x
    seen.y += y
  })
  return viewBetween(seen, onWay(from, page, bothWays(t)), straight)
}
