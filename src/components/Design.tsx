import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { toYmd } from '../lib/date'

const paths = {
  shelf: 'M3 4h4v16H3z M9 3h4v17H9z M15 5l3-1 4 15-3 1z M2 22h21',
  ribbon: 'M5 3Q13 3.5 19 3L19 21 12 16 5 21Z M8 6h8',
  bell: 'M5 10a7 7 0 0 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7m5 10a2 2 0 0 0 4 0',
  note: 'M4 3h16v12l-6 6H4z M14 21v-6h6M8 8h8m-8 4h5',
  sliders:
    'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m8 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  moon: 'M20.5 14A9 9 0 0 1 10 3.5a9 9 0 1 0 10.5 10.5Z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  calendar:
    'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M7 3v4m10-4v4M3 10h18m-14 5h2m4 0h2',
  shopping: 'M4 8h16l1 12H3L4 8z M8 9V7a4 4 0 0 1 8 0v2',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  paste: 'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6m-6 4h4',
  cart: 'M2 4h3l3 12h11l3-9H6m4 13a1 1 0 1 1-2 0 1 1 0 0 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  sort: 'M8 20V4m-5 5 5-5 5 5m3-5v16m-5-5 5 5 5-5',
  close: 'M6 6l12 12M6 18 18 6',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  repeat:
    'M7 6h10a4 4 0 0 1 4 4v2M10 3 7 6l3 3m7 9H7a4 4 0 0 1-4-4v-2m11 3 3 3-3 3',
  next: 'm9 6 6 6-6 6',
  prev: 'm15 6-6 6 6 6',
  plus: 'M12 5v14M5 12h14',
  check: 'm4 12 5 5L20 6',
  mail: 'M3 5h18v14H3z m0 1 9 7 9-7',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21v-2a8 8 0 0 1 16 0v2',
  sun: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0zM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  hidden:
    'm3 3 18 18M10 5.2c6-1.3 10 4 12 6.8-.7 1.3-1.8 2.8-3.3 4.1M6.4 6.4C4.3 8 2.8 10 2 12c3.5 6 9.7 9.1 15.6 5.6',
  heart: 'M12 21 3.8 13A5.5 5.5 0 0 1 12 5.7 5.5 5.5 0 0 1 20.2 13z',
} as const

export function Icon({
  name,
  size = 20,
}: {
  name: keyof typeof paths
  size?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}

export function WeekStrip({
  unit = 'event',
  date,
  counts,
  onSelect,
}: {
  date: Date
  unit?: string
  counts: Map<string, number>
  onSelect: (day: Date) => void
}) {
  const start = new Date(date)
  start.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  const today = toYmd(new Date())
  return (
    <div className="page-strip">
      {Array.from({ length: 7 }, (_, i) => {
        const day = new Date(start)
        day.setDate(start.getDate() + i)
        const key = toYmd(day)
        const n = counts.get(key) ?? 0
        return (
          <button
            key={key}
            aria-current={key === today ? 'date' : undefined}
            aria-pressed={key === toYmd(date)}
            data-past={key < today || undefined}
            aria-label={
              'Open ' +
              day.toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              }) +
              ', ' +
              n +
              ' ' +
              unit +
              (n === 1 ? '' : 's')
            }
            onClick={() => onSelect(day)}
          >
            <small>
              {day.toLocaleDateString(undefined, { weekday: 'short' })}
            </small>
            <span>{day.getDate()}</span>
            <span className="ink-marks">
              {Array.from({ length: Math.min(n, 4) }, (_, j) => (
                <i key={j} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}

const DismissContext = createContext<() => void>(() => {})

export function SheetClose({
  children,
  className = 'text-action',
}: {
  children?: ReactNode
  className?: string
}) {
  const dismiss = useContext(DismissContext)
  return (
    <button
      type="button"
      className={className}
      aria-label={children ? undefined : 'Close'}
      onClick={dismiss}
    >
      {children ?? <Icon name="close" />}
    </button>
  )
}

export function Sheet({
  title,
  children,
  onClose,
  unsaved = false,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  /** Ask before a stray tap or Escape throws away what was typed. */
  unsaved?: boolean
}) {
  const [asking, setAsking] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  const dismiss = (discard = false) => {
    if (unsaved && !discard) {
      setAsking(true)
      return
    }
    const dialog = ref.current
    if (!dialog || dialog.dataset.closing) return
    // If dismissed during entry, exit from the current frame instead of snapping open.
    const style = getComputedStyle(dialog)
    const { transform, opacity } = style
    dialog.style.transform = transform
    dialog.style.opacity = opacity
    dialog.dataset.closing = 'true'
    const exit = dialog
      .getAnimations()
      .find(
        (animation) =>
          'animationName' in animation &&
          animation.animationName === 'sheet-out',
      )
    if (!exit) return onClose()
    dialog.inert = true
    const finish = () => {
      if (dialog.open) onClose()
    }
    void exit.finished.then(finish, finish)
  }
  const sheet = (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            dismiss()
        }
      }}
    >
      <DismissContext.Provider value={() => dismiss()}>
        {children}
      </DismissContext.Provider>
    </dialog>
  )
  return (
    <>
      {sheet}
      {asking && (
        <Sheet title="Discard changes?" onClose={() => setAsking(false)}>
          <h2>Discard changes?</h2>
          <p className="empty-line">What you’ve typed hasn’t been saved.</p>
          <div className="field-pair">
            <SheetClose className="secondary">Keep editing</SheetClose>
            <button
              type="button"
              className="danger"
              onClick={() => {
                setAsking(false)
                dismiss(true)
              }}
            >
              Discard
            </button>
          </div>
        </Sheet>
      )}
    </>
  )
}
