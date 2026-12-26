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
  prepareLibrary,
  readyLibrary,
  type ShelfScene,
  type ShelfSpots,
} from '../../scene/library'
import { takePhotos } from '../album/photos'
import { useAlbum } from '../album/useAlbum'
import { halt } from '../board/glide'
import { boardBeside } from './board'
import { lookAround } from './lookAround'
import { stopAt, ways, type Stop } from './places'
import { useBricks } from './useBricks'

const books: Way = [0, 0]

/**
 * The bookcase while it is open: where the books are, where the reader looks,
 * the pictures that are built there, and the album of the ones before.
 */
export function useShelf(
  host: RefObject<HTMLElement | null>,
  goals: Goal[] | undefined,
  open: boolean,
  /** Told whenever the shelves move under whatever points at them. */
  moved: () => void,
) {
  const { pictures, keep } = useBricks(goals, open)
  const { pages, stone } = useAlbum(goals, open)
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
  const show = useEffectEvent((element: HTMLElement) => {
    const drawn = readyLibrary()!.showShelf(
      element,
      animateBooks(),
      pictures!,
      setSpots,
      boardBeside(element),
      halt(),
    )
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
  })
  useLayoutEffect(() => {
    const element = host.current
    if (!open || !element) return
    let gone = false
    const begin = () => {
      if (!gone && readyLibrary()) show(element)
    }
    if (readyLibrary()) begin()
    else void prepareLibrary().then(begin)
    return () => {
      gone = true
      around.current?.stop()
      scene.current?.stop()
      around.current = scene.current = null
      setSpots(null)
      setAt(books)
    }
  }, [open, host])
  useEffect(() => {
    if (pictures) scene.current?.show(pictures)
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
