import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNow } from '../../hooks/useNow'
import { haptic } from '../../lib/haptics'
import {
  boughtToday,
  circle,
  crossOut,
  putBack,
  toGet,
  uncircle,
} from '../../lib/shopping/list'
import { useSpace } from '../../lib/space'
import type { ShoppingItem } from '../../types'
import { BoughtToday } from './BoughtToday'
import { BuyAgain } from './BuyAgain'
import { ShopLine } from './ShopLine'
import { Slips, type Slip } from './Slips'
import { ToGet } from './ToGet'
import { useCrossedOut } from './useCrossedOut'
import { useHeldBack } from './useHeldBack'
import { useInShop } from './useInShop'
import { useJustAdded } from './useJustAdded'
import { useKeepFocus } from './useKeepFocus'
import { topOf, useKeepPlace } from './useKeepPlace'
import { oldWords, useWords } from './useWords'

type Props = {
  items: ShoppingItem[]
  /** They were just read, so what is new in them was not done here. */
  fromServer: boolean
  /** The words are for the slip that offers Undo. */
  onChange: (next: ShoppingItem[], undo?: string) => void
  /** Found on the shelf, so its slip opens with the page. */
  openThing: string | null
  onThingClosed: () => void
  /** The half-written words on the line. */
  kept: [string, (text: string) => void]
}

/** The shopping list, and under it what was bought before to circle again. */
export function ShoppingBook({
  items,
  fromServer,
  onChange,
  openThing,
  onThingClosed,
  kept,
}: Props) {
  const { aisleOrder } = useSpace().prefs
  const page = useRef<HTMLDivElement>(null)
  const [picked, setPicked] = useState<Slip | null>(null)
  const slip = picked ?? (openThing ? { thing: openThing } : null)
  const keep = useKeepPlace(page)
  // Its thing can be gone, and then there is no slip on the page after all.
  const waiting =
    slip !== null &&
    (typeof slip === 'string' || items.some(({ id }) => id === slip.thing))
  const shown = useHeldBack(items, fromServer, page, keep, waiting)
  const crossed = useCrossedOut(shown, page, keep, waiting)
  const seen = useJustAdded(items, fromServer, crossed)
  const { words, all, unfold } = useWords(shown)
  const buying = useInShop()
  const now = useNow()
  useKeepFocus(page)

  // Rows and words are only drawn again when they change, so what they call has
  // to stay the same as well. It looks up here what is current.
  const latest = useRef({ items, onChange, keep, buying })
  useLayoutEffect(() => {
    latest.current = { items, onChange, keep, buying }
  })
  const [taps] = useState(() => ({
    cross({ id, purchased }: ShoppingItem) {
      const { items, onChange, buying } = latest.current
      onChange(purchased ? putBack(items, id) : crossOut(items, id))
      buying()
      haptic()
    },
    putBack(id: string) {
      const { items, onChange, keep } = latest.current
      keep(page.current!.querySelector('.bought-today')!)
      onChange(putBack(items, id))
      haptic()
    },
    circle({ id, purchased }: ShoppingItem, el: Element) {
      const { items, onChange, keep } = latest.current
      keep(el)
      onChange(purchased ? circle(items, id) : uncircle(items, id))
      haptic()
    },
    open: (thing: string) => setPicked({ thing }),
  }))

  /** The folded words come in between, and what is in view stays there. */
  function showAll() {
    const top = topOf(page.current!.closest('.app-scroll')!)
    const aisles = page.current!.querySelectorAll('.shopping-again .aisle')
    const inView = [...aisles].find((aisle) => topOf(aisle) >= top)
    if (inView) keep(inView)
    unfold()
  }

  const left = toGet(items).length
  const today = useMemo(
    () => boughtToday(shown, now).filter(({ id }) => !crossed.has(id)),
    [shown, crossed, now],
  )
  // With nothing but circles in it, it would say nothing. Once it is there it
  // stays, also when the last word is circled.
  const some = words.some(({ id, purchased }) => purchased && !crossed.has(id))
  const [again, setAgain] = useState(some)
  if (some && !again) setAgain(true)

  const foot = (
    <p className="shopping-foot">
      <button type="button" onClick={() => setPicked('order')}>
        Order of the aisles
      </button>
      {oldWords(items).length > 0 && (
        <button type="button" onClick={() => setPicked('rub out')}>
          Rub out old words
        </button>
      )}
    </p>
  )
  return (
    <>
      <div className="shopping" ref={page}>
        <div className="shopping-list">
          <h1 className="shopping-count" tabIndex={-1} aria-live="polite">
            {left ? left + (left === 1 ? ' thing' : ' things') : 'Nothing'} to
            get
          </h1>
          <ShopLine items={items} onChange={onChange} kept={kept} />
          <ToGet
            items={shown}
            crossed={crossed}
            seen={seen}
            order={aisleOrder}
            onTap={taps.cross}
            onOpen={taps.open}
          />
          <BoughtToday things={today} onPutBack={taps.putBack} />
          {!items.length && (
            <p className="shopping-empty">
              Everything you write is sorted by aisle, and crossed out with a
              tap.
            </p>
          )}
          {!again && items.length > 0 && foot}
        </div>
        {again && (
          <div className="shopping-again">
            <h2>
              Buy again <small>circle what you need</small>
            </h2>
            <BuyAgain words={words} order={aisleOrder} onTap={taps.circle} />
            {all > words.length && (
              <p className="shopping-foot">
                <button type="button" onClick={showAll}>
                  All {all} things
                </button>
              </p>
            )}
            {foot}
          </div>
        )}
      </div>
      <Slips
        slip={slip}
        items={items}
        onChange={onChange}
        onClose={() => {
          setPicked(null)
          if (!picked) onThingClosed()
        }}
      />
    </>
  )
}
