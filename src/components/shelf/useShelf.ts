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
import { boardBeside } from './board'
import { lookAround } from './lookAround'
import { stopAt, ways, type Stop } from './places'
import { useBricks } from './useBricks'

const books: Way = [0, 0]
/** So long after the page with the board has come, it is there to read. */
const LATER = 600

/** Whether that has been so for a moment. */
function useLater(is: boolean) {
  const [isLater, setLater] = useState(false)
  useEffect(() => {
    if (!is) return
    const later = setTimeout(() => setLater(true), LATER)
    return () => {
      clearTimeout(later)
      setLater(false)
    }
  }, [is])
  return isLater
}

/**
 * The bookcase while it is open: where the books are, where the reader looks,
 * the pictures that are built there, and the album of the ones before.
 */
export function useShelf(
  host: RefObject<HTMLElement | null>,
  goals: Goal[] | undefined,
  open: boolean,
  /** Whether it stands beside the board, where one sees it from further away too. */
  isBeside: boolean,
  /** Told whenever the shelves move under whatever points at them. */
  moved: () => void,
) {
  const isSeen = useLater(isBeside) || open
  const { pictures, keep } = useBricks(goals, isSeen)
  const { pages, stone } = useAlbum(goals, isSeen)
  const [spots, setSpots] = useState<ShelfSpots | null>(null)
  const [at, setAt] = useState(books)
  const scene = useRef<ShelfScene | null>(null)
  const around = useRef<ReturnType<typeof lookAround> | null>(null)
  const stop = stopAt(at)

  /** Whoever looks at the album may open it, on its newest page. */
  const openSoon = useEffectEvent(() => {
    const newest = pages.at(-1)
    if (newest) takePhotos(newest, stone)
  })
  const show = useEffectEvent((library: Library, isAgain: boolean) => {
    const element = host.current!
    const drawn = library.showShelf(element, pictures!, setSpots, {
      ...{ isAgain, animate: animateBooks() },
      page: boardBeside(element),
    })
    scene.current = drawn
    around.current = lookAround(element, {
      look(way, motion) {
        drawn.look(way, motion)
        moved()
      },
      view: drawn.at,
      whereIs: drawn.whereIs,
      reach: drawn.reach,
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
    return showOnCanvas((library, isAgain) => show(library, isAgain || isLate))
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
      return at.some(Boolean)
    },
  }
}
