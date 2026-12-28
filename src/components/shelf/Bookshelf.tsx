import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { addressOf, indexOf } from '../../lib/addresses'
import { animateBooks } from '../../lib/bookAnimation'
import { haptic } from '../../lib/haptics'
import { volumes, type VolumeId } from '../../lib/notebooks'
import { ONE_PRESS } from '../../lib/onePress'
import { readyLibrary } from '../../scene/library'
import { usePlace } from '../notes/usePlace'
import { ShelfIndex, type ShelfContents } from '../ShelfIndex'
import { useCovers } from '../useCovers'
import { boardBeside, useTurn } from './board'
import { HoldTab } from './HoldTab'
import { OnTheShelf } from './OnTheShelf'
import { leftFor } from './places'
import { useHold } from './useHold'
import { useShelf } from './useShelf'

const album = indexOf('album')

export type ShelfHandle = {
  /** Opens the index of all books, with these words already in it. */
  lookFor: (words: string) => void
}

/**
 * The bookshelf over the page, and the tab at the foot of the page that opens it: how it
 * comes and goes, and how a book is chosen from it.
 */
export function Bookshelf({
  ref,
  screen,
  events,
  items,
  goals,
  reminders,
  children,
}: ShelfContents & {
  ref?: Ref<ShelfHandle>
  screen: VolumeId
  /** What a keyboard comes to between the tab and the shelf. */
  children: ReactNode
}) {
  const { covers } = useCovers()
  const current = volumes.find((volume) => volume.id === screen)!
  const { name, cloth } = covers[volumes.indexOf(current)]
  const navigate = useNavigate()
  const shelf = useRef<HTMLDialogElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const [browsing, setBrowsing] = useState(false)
  const [find, setFind] = useState('')
  const [lifted, setLifted] = useState(-1)
  const [open, setOpen] = useState(false)
  const tab = useHold({
    ...{ shelf, row, lift: setLifted },
    sinceOpened: () => since(openedAt),
    sinceClosed: () => since(closedAt),
    reveal: () => reveal(),
    choose: (url) => choose(url),
  })
  const around = useShelf(shelf, goals, open, {
    isBeside: screen === 'home',
    isPicking: tab.isPicking,
    moved: () => setLifted(-1),
    toBoard: () => choose(addressOf('home')),
  })
  const turnToBoard = useTurn()
  const { pictures, stop } = around
  const fade = useRef<Animation | undefined>(undefined)
  const openedAt = useRef(-Infinity)
  const closedAt = useRef(-Infinity)
  const pressedHere = useRef(false)
  const { pick } = usePlace()
  const here = useLocation()
  function reset() {
    setOpen(false)
    setLifted(-1)
    setBrowsing(false)
    setFind('')
  }
  useEffect(() => {
    readyLibrary()?.lift(lifted)
  }, [lifted])
  const since = (moment: { current: number }) =>
    performance.now() - moment.current
  /** Always sets off from what is on screen, so interrupting it never jumps. */
  function fadeTo(opacity: number, duration: number, done?: () => void) {
    const dialog = shelf.current!
    const from = getComputedStyle(dialog).opacity
    fade.current?.cancel()
    fade.current = dialog.animate([{ opacity: from }, { opacity }], {
      duration,
      fill: 'both',
      easing: 'ease-out',
    })
    fade.current.onfinish = () => done?.()
  }
  function close() {
    const dialog = shelf.current
    if (!dialog?.open || dialog.inert) return
    if (boardBeside(dialog)) {
      // Both at once, so that the shelf stays in sight as it changes hands.
      flushSync(() => {
        dismiss()
        turnToBoard()
      })
      return
    }
    if (!animateBooks()) {
      dismiss()
      return
    }
    dialog.inert = true
    around.leave()
    fadeTo(0, 280, dismiss)
  }
  function dismiss() {
    const dialog = shelf.current
    if (dialog) {
      dialog.inert = false
      dialog.close()
    }
    fade.current?.cancel()
    reset()
  }
  function reveal() {
    tab.forget()
    const dialog = shelf.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    openedAt.current = performance.now()
    pressedHere.current = false
    // The board stays in sight while the reader turns from it.
    const board = boardBeside(dialog)
    if (animateBooks() && !board) {
      fade.current = dialog.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 260,
        fill: 'both',
        easing: 'ease-out',
      })
    }
    if (board) flushSync(() => setOpen(true))
    else setOpen(true)
    haptic()
  }
  useImperativeHandle(ref, () => ({
    lookFor(words) {
      setFind(words)
      setBrowsing(true)
      reveal()
    },
  }))
  function choose(url: string) {
    const destination = volumes.findIndex(
      (volume) => url === volume.url || url.startsWith(volume.url + '&'),
    )
    haptic()
    // The keyed header keeps the dialog in place until the destination
    // commits. Closing it before navigate() exposes a frame of the old page.
    if (volumes[destination] === current) {
      close()
      // What was open already is no step to go back over.
      if (url === here.pathname + here.search)
        navigate(url, { replace: true, state: here.state })
      else if (screen === 'notes') pick(url)
      else navigate(url)
      return
    }
    const leave = () => {
      if (!browsing && around.spots) readyLibrary()?.pick(destination)
      navigate(url)
    }
    // Chosen while the shelf is still appearing: let it finish, but quickly.
    if (fade.current?.playState === 'running') fadeTo(1, 110, leave)
    else around.whenThere(leave)
  }
  /** What the tab at the foot of the shelf is about, if it is another book. */
  const held = covers[stop === 'album' ? album : lifted]
  return (
    <>
      <HoldTab
        label={name}
        hint="All books"
        cloth={cloth}
        aria-label={name + '. Open bookshelf'}
        aria-haspopup="dialog"
        aria-expanded={open}
        {...tab.on}
      />
      {children}
      <dialog
        className="bookshelf"
        aria-label="Bookshelf"
        ref={shelf}
        onClose={reset}
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        // Letting go of the press that opened the shelf, or the second half of
        // a double tap, lands on Close. Only a press that began here counts.
        onPointerDownCapture={(e) => {
          pressedHere.current =
            since(openedAt) > ONE_PRESS ||
            !(e.target as Element).closest('.hold-notch')
        }}
        onClickCapture={(e) => {
          if (!e.detail) return
          const meant = '.book-slot, .shelf-album, .library-card, .hold-notch'
          // What else there is passes by, and nobody means to press that.
          const isInPassing = !(e.target as Element).closest(meant)
          if (!pressedHere.current || (isInPassing && around.hurry()))
            e.stopPropagation()
        }}
        onClick={(e) => {
          if (e.target !== e.currentTarget) return
          if (!around.tapped(e.clientX, e.clientY)) close()
        }}
      >
        {open && (
          <>
            <OnTheShelf
              screen={screen}
              around={around}
              row={row}
              lifted={lifted}
              lift={setLifted}
              browsing={browsing}
              browse={() => setBrowsing(true)}
              choose={choose}
            />
            <HoldTab
              label={
                stop && stop !== 'album' && pictures
                  ? leftFor(pictures, stop)
                  : (held?.name ?? name)
              }
              hint="Close"
              cloth={held?.cloth ?? cloth}
              hidden={browsing}
              aria-label="Close bookshelf"
              onClick={() => {
                closedAt.current = performance.now()
                close()
              }}
            />
            {browsing && (
              <ShelfIndex
                items={items}
                events={events}
                goals={goals}
                reminders={reminders}
                find={find}
                back={() => setBrowsing(false)}
                choose={choose}
              />
            )}
          </>
        )}
      </dialog>
    </>
  )
}
