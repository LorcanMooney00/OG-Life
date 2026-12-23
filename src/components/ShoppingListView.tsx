import { useSlidingPill } from '../hooks/useMotion'
import { useMemo, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type UniqueIdentifier,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import type { ShoppingItem } from '../types'
import { haptic } from '../lib/haptics'
import { ShopMode } from './shopping/ShopMode'
import './shopping/Shopping.css'
import { ShoppingRow } from './shopping/ShoppingRow'
import { penOf, useCrossedOut } from './shopping/useCrossedOut'
import { CrossedOut, Quantity } from './shopping/Written'
import { ShoppingComposer } from './shopping/ShoppingComposer'
import { ShoppingEditSheet } from './shopping/ShoppingEditSheet'

import { Icon, Sheet, SheetClose } from './Design'

type Props = {
  focusItem?: string | null
  onCloseIndexed: () => void
  items: ShoppingItem[]
  beforeTrip: Set<string> | null
  onTripChange: (previous: Set<string> | null) => void
  onChange: (next: ShoppingItem[]) => void
}

export function ShoppingListView({
  focusItem,
  onCloseIndexed,
  items,
  onChange,
  beforeTrip,
  onTripChange,
}: Props) {
  const [confirmClear, setConfirmClear] = useState(false)
  const purchased = items.filter((item) => item.purchased).length
  const [query, setQuery] = useState('')
  const [showCompleted, setShowCompleted] = useState(false)
  const [searching, setSearching] = useState(false)
  const [reordering, setReordering] = useState(false)
  const remaining = items.length - purchased
  const [editing, setEditing] = useState<ShoppingItem | null>(null)
  const indexed = items.find((item) => item.id === focusItem)
  const activeEdit = editing ?? indexed
  function closeEditor() {
    setEditing(null)
    if (indexed) onCloseIndexed()
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((it) => {
      const inName = it.name.toLowerCase().includes(q)
      const inQty = it.quantity?.toLowerCase().includes(q)
      return inName || Boolean(inQty)
    })
  }, [items, query])

  const { crossed, cross } = useCrossedOut()
  const active = filtered.filter((i) => !i.purchased)
  // Words just ticked stay a moment, so they are seen being crossed out.
  const listed = filtered.filter((i) => !i.purchased || crossed.has(i.id))
  const completed = filtered.filter((i) => i.purchased)

  const toggle = (id: string, purchasedFlag: boolean) => {
    haptic('light')
    if (purchasedFlag) cross(id)
    onChange(
      items.map((i) => (i.id === id ? { ...i, purchased: purchasedFlag } : i)),
    )
  }

  const remove = (id: string) => onChange(items.filter((i) => i.id !== id))

  const saveEdit = (
    id: string,
    next: { name: string; quantity: string | null },
  ) => {
    onChange(
      items.map((i) =>
        i.id === id ? { ...i, name: next.name, quantity: next.quantity } : i,
      ),
    )
    closeEditor()
  }

  const clearPurchased = () => {
    if (!purchased) return
    haptic('medium')
    setShowCompleted(false)
    onChange(items.filter((i) => !i.purchased))
  }

  // @dnd-kit sensors: pointer for desktop, touch with a 200ms activation delay
  // so list scrolling and row taps still work — only a deliberate press-and-
  // hold on the grip handle starts a reorder.
  const sensors = useSensors(
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 5 },
    }),
  )

  const dragEnabled = reordering && !searching

  const describePosition = (id: UniqueIdentifier, target: UniqueIdentifier) => {
    const name = active.find((item) => item.id === id)?.name ?? 'Item'
    const position = active.findIndex((item) => item.id === target) + 1
    return position
      ? name + ', position ' + position + ' of ' + active.length
      : name
  }
  const announcements: Announcements = {
    onDragStart: ({ active: item }) =>
      'Picked up ' + describePosition(item.id, item.id),
    onDragOver: ({ active: item, over }) =>
      over ? describePosition(item.id, over.id) : 'Outside the list',
    onDragEnd: ({ active: item, over }) =>
      over ? 'Placed ' + describePosition(item.id, over.id) : 'Order unchanged',
    onDragCancel: () => 'Reordering cancelled',
  }

  const handleDragEnd = (e: DragEndEvent) => {
    const { active: draggedId, over } = e
    if (!over || draggedId.id === over.id) return
    const oldIndex = active.findIndex((i) => i.id === draggedId.id)
    const newIndex = active.findIndex((i) => i.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    haptic('light')
    // Reuse the numbers already there, so only the items that moved are saved.
    let last = -Infinity
    const places = active.map(
      (item) => (last = Math.max(item.sortOrder, last + 1)),
    )
    const reordered = arrayMove(active, oldIndex, newIndex).map((it, i) => ({
      ...it,
      sortOrder: places[i],
    }))
    onChange([...reordered, ...completed])
  }

  const displayBought = showCompleted || !!query.trim()
  const displayActive = !showCompleted || !!query.trim()
  const filters = useSlidingPill<HTMLDivElement>(
    beforeTrip ? 'trip' : query.trim() ? 'search' : showCompleted,
  )
  const resetTools = () => {
    setReordering(false)
    setQuery('')
    setSearching(false)
  }
  const switchMode = (inStore: boolean) => {
    document.querySelector('.app-scroll')?.scrollTo(0, 0)
    resetTools()
    onTripChange(
      inStore
        ? new Set(items.filter((item) => item.purchased).map((item) => item.id))
        : null,
    )
    setShowCompleted(false)
  }

  const editor = activeEdit && (
    <ShoppingEditSheet
      key={activeEdit.id}
      item={activeEdit}
      onClose={() => closeEditor()}
      onSave={(next) => saveEdit(activeEdit.id, next)}
      onDelete={() => {
        remove(activeEdit.id)
        closeEditor()
      }}
    />
  )
  if (beforeTrip)
    return (
      <>
        <ShopMode
          items={items}
          crossed={crossed}
          previous={beforeTrip}
          onChange={onChange}
          onToggle={toggle}
          onExit={() => switchMode(false)}
        />
        {editor}
      </>
    )

  return (
    <div className="groceries">
      <div className="shop-title">
        <h1>Shopping list</h1>
        {remaining > 0 && (
          <button className="primary" onClick={() => switchMode(true)}>
            <Icon name="cart" size={19} />
            Start shop
          </button>
        )}
      </div>
      <div className="shopping-layout">
        <section
          className="panel shopping-entry"
          aria-label="Add to shopping list"
        >
          <div className="shop-entry-heading">
            <h2>Add items</h2>
            <Icon name="shopping" size={23} />
          </div>
          <ShoppingComposer
            items={items}
            showRecents
            onChange={(next) => {
              resetTools()
              setShowCompleted(false)
              onChange(next)
            }}
          />
        </section>
        <div className="panel shopping-items">
          <div className="shop-tools">
            <div
              ref={filters}
              className="segmented"
              role="group"
              aria-label="Shopping filters"
            >
              {[false, true].map((bought) => (
                <button
                  key={String(bought)}
                  aria-pressed={showCompleted === bought && !query.trim()}
                  onClick={() => {
                    resetTools()
                    setShowCompleted(bought)
                  }}
                >
                  {bought ? 'Bought' : 'To buy'}{' '}
                  <span>{bought ? purchased : remaining}</span>
                </button>
              ))}
            </div>
            {(remaining > 1 || reordering) && !showCompleted && !searching && (
              <button
                className="shop-order"
                aria-pressed={reordering}
                onClick={() => setReordering(!reordering)}
              >
                {reordering ? 'Done' : 'Reorder'}
              </button>
            )}
            {!reordering && (
              <button
                className="shop-tool"
                aria-label={searching ? 'Close search' : 'Search shopping list'}
                aria-expanded={searching}
                onClick={() => {
                  setSearching(!searching)
                  setQuery('')
                }}
              >
                <Icon name={searching ? 'close' : 'search'} size={19} />
              </button>
            )}
          </div>
          {searching && (
            <div className="input-wrap search">
              <Icon name="search" size={17} />
              <input
                autoFocus
                type="search"
                aria-label="Search all items"
                placeholder="Search all items"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') resetTools()
                }}
              />
            </div>
          )}
          {reordering && (
            <p className="empty-line">Drag the handles to change the order.</p>
          )}
          {displayActive && listed.length > 0 && (
            <>
              {query.trim() && <h2 className="section-label">To buy</h2>}
              <DndContext
                accessibility={{ announcements }}
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={active.map((i) => i.id)}
                  strategy={verticalListSortingStrategy}
                  disabled={!dragEnabled}
                >
                  <ul className="shop-rows">
                    {listed.map((item) =>
                      item.purchased ? (
                        <CrossedOut
                          key={item.id}
                          item={item}
                          closing={!!crossed.get(item.id)}
                        />
                      ) : (
                        <ShoppingRow
                          key={item.id}
                          item={item}
                          onToggle={() => toggle(item.id, true)}
                          onOpenEdit={() => setEditing(item)}
                          draggable={dragEnabled}
                        />
                      ),
                    )}
                  </ul>
                </SortableContext>
              </DndContext>
            </>
          )}
          {displayBought && completed.length > 0 && (
            <>
              {query.trim() && <h2 className="section-label">Bought</h2>}
              <ul className="shop-rows">
                {completed.map((item) => (
                  <li data-shop-row="" data-pen={penOf(item.id)} key={item.id}>
                    <button
                      className="check-item bought"
                      onClick={() => toggle(item.id, false)}
                      aria-label={'Mark ' + item.name + ' as not bought'}
                    >
                      <span>
                        <Icon name="check" size={14} />
                      </span>
                    </button>
                    <button
                      className="shop-item purchased"
                      onClick={() => setEditing(item)}
                    >
                      <b className="struck">{item.name}</b>{' '}
                      <Quantity value={item.quantity} />
                      <Icon name="next" size={15} />
                    </button>
                  </li>
                ))}
              </ul>
              {!query.trim() && (
                <button
                  className="text-action clear-bought"
                  onClick={() => setConfirmClear(true)}
                >
                  Clear bought items
                </button>
              )}
            </>
          )}
          {!(
            (displayActive && active.length) ||
            (displayBought && completed.length)
          ) && (
            <div className="empty-state">
              <span className="icon-tile">
                <Icon
                  name={
                    query.trim()
                      ? 'search'
                      : remaining === 0 && purchased
                        ? 'check'
                        : 'shopping'
                  }
                />
              </span>
              <p>
                {query.trim()
                  ? 'No matching items'
                  : showCompleted
                    ? 'Nothing bought yet.'
                    : purchased
                      ? 'Everything’s checked off.'
                      : 'Your list is empty.'}
              </p>
            </div>
          )}
        </div>
      </div>
      {confirmClear && (
        <Sheet
          title="Clear bought items?"
          onClose={() => setConfirmClear(false)}
        >
          <h2>Clear bought items?</h2>
          <p className="empty-line">
            This removes {purchased} {purchased === 1 ? 'item' : 'items'} for
            everyone on this list, and from your “Buy again” suggestions. It
            can’t be undone.
          </p>
          <div className="field-pair">
            <SheetClose className="secondary">Cancel</SheetClose>
            <button
              className="danger"
              onClick={() => {
                clearPurchased()
                setConfirmClear(false)
              }}
            >
              Clear {purchased} {purchased === 1 ? 'item' : 'items'}
            </button>
          </div>
        </Sheet>
      )}
      {editor}
    </div>
  )
}
