import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { animateBooks } from '../../lib/bookAnimation'
import { waits, type Place } from '../../lib/bricks/pictures'
import type { Goal } from '../../lib/goals'
import { haptic } from '../../lib/haptics'
import type { Way } from '../../scene/gaze'
import {
  dressFrames,
  readyLibrary,
  showOnCanvas,
  type ShelfScene,
  type ShelfSpots,
} from '../../scene/library'
import type { Library } from '../../scene/scene'
import { takePhotos } from '../album/photos'
import { useAlbum } from '../album/useAlbum'
import { followMover, isSmaller } from '../board/glide'
import { boardBeside } from './board'
import { lookCloser } from './lookCloser'
import { stopAt, ways, type Stop } from './places'
import { useBricks } from './useBricks'

/** Whether it is on show already, and whether it was drawn until the device took the graphics
 * away. */
type Again = { isAgain: boolean; isBack: boolean }

const books: Way = [0, 0]
/** So long after the page with the board has come, whatever the start took is given back.
 * An iPhone would have to find room for the pictures on top of that. */
const LATER = 3000
/** Whether nobody has been anywhere else since the app was opened. */
let isStart = true

/** Whether a bookcase beside the board has to look right: in a while, or as soon as the
 * reader has the board any smaller, and is about to see both. Whoever comes from another
 * book goes past it on the way. */
function useSoon(isBeside: boolean) {
  const [isSoon, setSoon] = useState(() => isBeside && !isStart)
  useEffect(() => {
    if (!isBeside) return void (isStart = false)
    const now = () => setSoon(true)
    // It may have been left like that.
    const later = setTimeout(now, isSmaller() ? 0 : LATER)
    const stop = followMover(() => isSmaller() && now())
    return () => {
      isStart = false
      clearTimeout(later)
      stop()
      setSoon(false)
    }
  }, [isBeside])
  return isSoon
}

/**
 * The bookcase while it is open: where the books are, where the reader looks,
 * the pictures that are built there, and the album of the ones before.
 */
export function useShelf(
  host: RefObject<HTMLElement | null>,
  goals: Goal[] | undefined,
  open: boolean,
  {
    isBeside,
    isPicking,
    moved,
    toBoard,
  }: {
    /** Whether it stands beside the board, where one sees it from further away too. */
    isBeside: boolean
    /** Whether the finger that opens it goes along the books already. */
    isPicking: () => boolean
    /** Told whenever the shelves move under whatever points at them. */
    moved: () => void
    /** Goes to the board, which one sees beside a small bookcase. */
    toBoard: () => void
  },
) {
  const isSeen = useSoon(isBeside) || open
  const { pictures, keep } = useBricks(goals, isSeen)
  const { pages, stone } = useAlbum(goals, isSeen)
  const [spots, setSpots] = useState<ShelfSpots | null>(null)
  const [at, setAt] = useState(books)
  const scene = useRef<ShelfScene | null>(null)
  const around = useRef<ReturnType<typeof lookCloser> | null>(null)
  const stop = stopAt(at)

  /** Whoever looks at the album may open it, on its newest page. */
  const openSoon = useEffectEvent(() => {
    const newest = pages.at(-1)
    if (newest) takePhotos(newest, stone)
  })
  const turn = useEffectEvent(toBoard)
  const show = useEffectEvent((library: Library, how: Again) => {
    const element = host.current!
    const placed = (spots: ShelfSpots) => {
      setSpots(spots)
      around.current?.arranged()
    }
    const drawn = library.showShelf(element, pictures!, placed, {
      ...{ ...how, isPicking: isPicking(), animate: animateBooks() },
      page: boardBeside(element),
    })
    scene.current = drawn
    around.current = lookCloser(element, drawn, {
      ...{ moved, turn: () => turn() },
      arrived(at) {
        setAt(at)
        const stop = stopAt(at)
        if (stop === 'album') openSoon()
        else if (stop) drawn.glow(stop)
      },
    })
    return () => {
      around.current?.stop()
      drawn.stop()
      around.current = scene.current = null
      setSpots(null)
      setAt(books)
    }
  })
  useLayoutEffect(() => {
    if (!open || !host.current) return
    // Whoever has the plain shelf in front of them may be about to press something.
    const isLate = !readyLibrary()
    return showOnCanvas((library, isBack) =>
      show(library, { isAgain: isBack || isLate, isBack }),
    )
  }, [open, host])
  useEffect(() => {
    if (pictures) dressFrames(pictures)
  }, [pictures])

  function build(place: Place) {
    if (!pictures || !waits(pictures, place)) return
    scene.current?.grow(place)
    keep(place)
    haptic('success')
  }
  return {
    spots,
    pictures,
    /** The picture or the album, if one of those is looked at. */
    stop,
    leave: () => scene.current?.leave(),
    /** Once the reader looks at the shelf, and is not on the way from the board. */
    whenThere: (done: () => void) =>
      scene.current ? scene.current.land(done) : done(),
    /** On the way from the board a tap is only a wish to be there. */
    hurry: () => scene.current?.hurry() ?? false,
    /** Looks at one of those, or at the books again. */
    lookAt: (stop?: Stop) => around.current?.go(stop ? ways[stop] : books),
    build,
    /** A tap beside the books, and whether it was of any use. */
    tapped(x: number, y: number) {
      if (around.current?.tapped(x, y)) return true
      if (stop && stop !== 'album') build(stop)
      // Nobody means to close a shelf that they have made larger or smaller to look at it.
      return at.some(Boolean) || !!around.current?.isFree()
    },
  }
}
