import { useMemo, useRef, useState } from 'react'
import { Icon, Sheet, SheetClose } from '../Design'
import type { ShoppingItem } from '../../types'
import { haptic } from '../../lib/haptics'
import {
  addItems,
  buyAgain,
  itemKey,
  MAX_ITEM_NAME,
  MAX_QUANTITY,
  parseShoppingList,
  suggestions,
} from '../../lib/shoppingList'

type Props = {
  items: ShoppingItem[]
  onChange: (items: ShoppingItem[]) => void
  showRecents?: boolean
}

export function ShoppingComposer({
  items,
  onChange,
  showRecents = false,
}: Props) {
  const [value, setValue] = useState('')
  const [quantity, setQuantity] = useState('')
  const [batch, setBatch] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const nameInput = useRef<HTMLInputElement>(null)
  const query = itemKey(value)
  const duplicate = items.find((i) => !i.purchased && itemKey(i.name) === query)
  const recent = useMemo(() => suggestions(items), [items])
  const matches = recent
    .filter((i) => itemKey(i.name).includes(query))
    .slice(0, showRecents ? 8 : 4)
  const parsed = batch === null ? null : parseShoppingList(batch, items)
  const save = (next: ShoppingItem[], keepFocus = false) => {
    haptic('light')
    onChange(next)
    setValue('')
    setQuantity('')
    setBatch(null)
    if (keepFocus) nameInput.current?.focus()
  }

  return (
    <div
      className="composer"
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false)
      }}
    >
      <form
        className="input-wrap"
        onSubmit={(e) => {
          e.preventDefault()
          if (!query || duplicate) return
          save(addItems(items, [{ name: value, quantity }]), true)
        }}
      >
        <Icon name="plus" size={18} />
        <input
          ref={nameInput}
          maxLength={MAX_ITEM_NAME}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text')
            if (pasted.trim().includes('\n')) {
              e.preventDefault()
              setBatch(pasted)
            }
          }}
          aria-label="Item name"
          placeholder="Add an item…"
          enterKeyHint="done"
          autoComplete="off"
        />
        {(query || quantity) && (
          <input
            className="add-quantity"
            aria-label="Quantity"
            placeholder="Qty"
            maxLength={MAX_QUANTITY}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        )}
        {query ? (
          <button className="small-primary" disabled={!!duplicate}>
            Add
          </button>
        ) : (
          <button
            type="button"
            className="multi-open"
            title="Add multiple items"
            aria-label="Add multiple items"
            onClick={() => setBatch('')}
          >
            <Icon name="paste" size={19} />
          </button>
        )}
      </form>
      {duplicate && (
        <div className="duplicate-note" role="status">
          <span>Already on your list</span>
          <button
            className="text-action"
            onClick={() =>
              save(addItems(items, [{ name: value, quantity }]), true)
            }
          >
            Add another
          </button>
        </div>
      )}
      {(showRecents || focused) && matches.length > 0 && !duplicate && (
        <div className="repurchase">
          <div className="section-label">Buy again</div>
          <div className="recent-items">
            {matches.map((item) => (
              <button
                key={item.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => save(buyAgain(items, item, quantity), !!query)}
                aria-label={'Buy ' + item.name + ' again'}
              >
                <Icon name="plus" size={16} />
                <span>{item.name}</span>
                {item.quantity && item.quantity !== '1' && (
                  <small>{item.quantity}</small>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
      {batch !== null && parsed && (
        <Sheet
          title="Add multiple items"
          onClose={() => setBatch(null)}
          unsaved={!!batch.trim()}
        >
          <div className="sheet-heading">
            <h2>Add multiple items</h2>
            <SheetClose>Cancel</SheetClose>
          </div>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault()
              if (parsed.entries.length) save(addItems(items, parsed.entries))
            }}
          >
            <label>
              Type or paste one item per line
              <textarea
                rows={6}
                placeholder={'2 x Milk\nBread\nApples x 6'}
                value={batch}
                onChange={(e) => setBatch(e.target.value)}
              />
            </label>
            {parsed.entries.length > 0 && (
              <ul className="batch-preview">
                {parsed.entries.map((row) => (
                  <li key={row.name}>
                    <span>{row.name}</span>
                    <b>× {row.quantity || '1'}</b>
                  </li>
                ))}
              </ul>
            )}
            {parsed.skipped > 0 && (
              <p className="series-note" role="status">
                {parsed.skipped}{' '}
                {parsed.skipped === 1 ? 'duplicate' : 'duplicates'} skipped.
              </p>
            )}
            <button className="primary" disabled={!parsed.entries.length}>
              Add {parsed.entries.length || ''}{' '}
              {parsed.entries.length === 1 ? 'item' : 'items'}
            </button>
          </form>
        </Sheet>
      )}
    </div>
  )
}
