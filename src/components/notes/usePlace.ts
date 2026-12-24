import { useLocation, useNavigate } from 'react-router-dom'
import { addressOf } from '../../lib/addresses'
import { createId } from '../../lib/id'
import { useOpenBook } from './useOpenBook'

/** What goes along with an address of this book. */
type Along = {
  /** It was opened from the contents, so they are one step back. */
  inside?: boolean
  /** The line to open the page at. */
  openAt?: number
  /** A page that was just taken, with nothing on it yet. */
  fresh?: boolean
  /** It was found from the shelf, not in the contents as they were. */
  startsOver?: boolean
}

const contents = addressOf('notes')
const pageAt = (id: string) => addressOf('notes', { entry: id })

/** Where the Notes book is open, as the address has it, and the ways from there. */
export function usePlace() {
  const { search, state, key } = useLocation()
  const navigate = useNavigate()
  const isOpenBook = useOpenBook()
  const asked = new URLSearchParams(search)
  const id = asked.get('entry') ?? undefined
  const at = id ? 'page' : asked.has('torn') ? 'torn' : 'contents'
  const { inside, openAt, fresh, startsOver } = (state ?? {}) as Along

  /**
   * On a phone a page lies over the contents, and going back uncovers them. From one
   * page to the next, or where both are in view, going back leaves the book.
   */
  function step(to: string, along?: Along) {
    const isOver = at === 'contents' && !isOpenBook
    return {
      to,
      replace: !isOver,
      state: { ...along, inside: isOver || inside },
    }
  }
  function go({ to, ...how }: ReturnType<typeof step>) {
    void navigate(to, how)
  }
  /** It is only kept once something is written on it. */
  const toNewPage = () => step(pageAt(createId()), { fresh: true })
  return {
    /** Another one with each step, also with one to the same page again. */
    key,
    at,
    id,
    inside,
    openAt,
    fresh,
    startsOver,
    toPage: (id: string, openAt?: number) => step(pageAt(id), { openAt }),
    toTornPages: () => step(addressOf('notes', { torn: '1' })),
    toNewPage,
    takePage: () => go(toNewPage()),
    /** For what was picked in the index of the shelf, which lies over this book. */
    pick(to: string) {
      const isOverContents = at === 'contents' || isOpenBook
      if (isOverContents && to !== contents) go(step(to, { startsOver: true }))
      else void navigate(to)
    },
    /** Goes back over the step from the contents, as the phone's own Back does. */
    leave() {
      if (inside) void navigate(-1)
      else void navigate(contents, { replace: true })
    },
  }
}
