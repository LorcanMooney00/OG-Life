import { useMemo, useRef, useState } from 'react'
import { haptic } from '../../lib/haptics'
import { isLong, noted } from '../../lib/shopping/amount'
import { nameKey, write } from '../../lib/shopping/list'
import { outOfTin, readLine, type Written } from '../../lib/shopping/readLine'
import { said } from '../../lib/shopping/said'
import type { ShoppingItem } from '../../types'
import { offers, pieces } from './offers'
import { IconPencil } from './ShoppingIcons'
import { Word } from './Word'

type Props = {
  items: ShoppingItem[]
  /** Only called when something on the list has changed. */
  onChange: (next: ShoppingItem[]) => void
  /** Where half-written words are kept, if this line goes away meanwhile. */
  kept?: [string, (text: string) => void]
}

/** The line to write on. It takes "2 milk, bread, 500g mince", or a whole list. */
export function ShopLine({ items, onChange, kept }: Props) {
  const own = useState('')
  const [text, setText] = kept ?? own
  const [writing, setWriting] = useState(false)
  const [answer, setAnswer] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const things = useMemo(() => readLine(text), [text])
  const words = useMemo(() => offers(items, text), [items, text])

  function add(written: Written[]) {
    if (!written.length) return
    const next = write(items, written)
    setAnswer(said(items, next, written))
    setText('')
    haptic()
    // The next thing can be written straight away.
    field.current?.focus({ preventScroll: true })
    if (next !== items) onChange(next)
  }

  return (
    <form
      className="shop-line"
      onSubmit={(e) => {
        e.preventDefault()
        add(things)
      }}
    >
      <IconPencil />
      <div>
        <input
          ref={field}
          data-add-here=""
          aria-label="Write what you need"
          placeholder={
            writing ? '2 milk, bread, 500g mince' : 'Write what you need'
          }
          autoComplete="off"
          enterKeyHint="enter"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setAnswer('')
          }}
          onFocus={() => setWriting(true)}
          onBlur={() => setWriting(false)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text').trim()
            // One line goes in as it is. Browsers run several into one another.
            if (!/[\r\n]/.test(pasted)) return
            e.preventDefault()
            const { selectionStart, selectionEnd } = e.currentTarget
            const parts = [
              text.slice(0, selectionStart ?? undefined),
              ...readLine(pasted).map(asWritten),
              text.slice(selectionEnd ?? text.length),
            ]
            setText(
              parts
                .map((part) => part.replace(/^[\s,]+|[\s,]+$/g, ''))
                .filter(Boolean)
                .join(', '),
            )
            setAnswer('')
          }}
        />
        {things.length > 0 && (
          <button className="shop-add" onMouseDown={(e) => e.preventDefault()}>
            {things.length > 1 ? 'Add ' + things.length : 'Add'}
          </button>
        )}
      </div>
      {text.trim() && (
        <p className="shop-words">
          {words.map(({ name, quantity, listed }) => {
            const note = noted(quantity)
            return (
              <Word
                key={nameKey(name)}
                name={name}
                note={isLong(note) ? '' : note}
                aria-pressed={listed}
                // The line keeps the focus, and with it the keyboard stays up.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  const { before, amount } = pieces(text)
                  add([
                    ...readLine(before).filter(
                      (thing) => nameKey(thing.name) !== nameKey(name),
                    ),
                    outOfTin({ name, quantity: amount }),
                  ])
                }}
              />
            )
          })}
        </p>
      )}
      <p className="shop-said" role="status">
        {answer}
      </p>
    </form>
  )
}

const asWritten = ({ name, quantity }: Written) =>
  quantity ? quantity + ' ' + name : name
