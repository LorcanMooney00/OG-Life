import { useState } from 'react'
import { haptic } from '../../lib/haptics'
import { eachOnce, nameKey } from '../../lib/shopping/list'
import type { ShoppingItem } from '../../types'
import { Sheet, SheetClose } from '../Design'
import { Word } from './Word'

type Props = {
  /** What is not on the list. */
  things: ShoppingItem[]
  /** The slip closes by itself afterwards. */
  onRubOut: (ids: string[]) => void
  onClose: () => void
}

/** Old words to strike out, and then to rub out all together. */
export function RubOut({ things, onRubOut, onClose }: Props) {
  // By name, as a word that both of you wrote stands here once.
  const [struck, setStruck] = useState<ReadonlySet<string>>(new Set())
  const isStruck = ({ name }: ShoppingItem) => struck.has(nameKey(name))
  const words = eachOnce(things).sort((a, b) => a.name.localeCompare(b.name))
  const count = words.filter(isStruck).length
  const strike = (some: ShoppingItem[], out: boolean) => {
    const next = new Set(struck)
    for (const { name } of some)
      if (out) next.add(nameKey(name))
      else next.delete(nameKey(name))
    setStruck(next)
    haptic()
  }
  return (
    <Sheet title="Rub out old words" onClose={onClose}>
      <div className="rub-out">
        <div className="sheet-heading">
          <h2>Rub out old words</h2>
          <SheetClose>{words.length ? 'Cancel' : 'Close'}</SheetClose>
        </div>
        {words.length ? (
          <>
            <div className="rub-out-how">
              <p>Tap the words you won’t buy again.</p>
              <button
                type="button"
                className="text-action"
                aria-pressed={count === words.length}
                onClick={() => strike(words, count < words.length)}
              >
                All of them
              </button>
            </div>
            <div className="shop-words">
              {words.map((word) => (
                <Word
                  key={word.id}
                  name={word.name}
                  struck={isStruck(word)}
                  role="checkbox"
                  aria-checked={isStruck(word)}
                  onClick={() => strike([word], !isStruck(word))}
                />
              ))}
            </div>
            <div className="rub-out-foot">
              <button
                type="button"
                className="primary"
                disabled={!count}
                onClick={() => {
                  onRubOut(things.filter(isStruck).map(({ id }) => id))
                  onClose()
                }}
              >
                Rub out {count || ''} {count === 1 ? 'word' : 'words'}
              </button>
            </div>
          </>
        ) : (
          <p>There are no old words to rub out.</p>
        )}
      </div>
    </Sheet>
  )
}
