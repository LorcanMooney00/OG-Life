import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from 'react'
import { createPortal } from 'react-dom'
import { openKeyboard } from '../../../lib/keyboard'
import type { News } from '../../../lib/notes/note'
import { TickMark } from '../../EventCheck'
import { useWriting } from './fetchWriting'
import { LineBar } from './LineBar'
import { marksBetween, pageOf, rowsOf } from './rows'
import { StillLines } from './StillLines'
import type { OpenPage, Said } from './writing/openPage'

export type LinesHandle = {
  /** Puts the pen on the line that waits at the end, or the only one of a bare page. */
  addLine: () => void
  undo: () => void
  untickAll: () => void
}

export type LinesProps = {
  ref?: Ref<LinesHandle>
  id: string
  /** Taken in as it changes elsewhere, without moving the pen or being undone. */
  body: string
  /** What someone else did to it, shown until the page is left. */
  news?: News
  /** Their name, for beside those lines. */
  by?: string
  /** A page that has just been taken, with the pen already on it. */
  fresh?: boolean
  /** The place of the line that was looked for. */
  openAt?: number
  onChange: (body: string) => void
  /** While the pen is on the page, the bar takes the place of the foot. */
  onWriting: (writing: boolean) => void
  onCanUndo: (canUndo: boolean) => void
  /** Out to the contents, from the bar. Left out where they are already in view. */
  onContents?: () => void
}

/** The lines of a page, to read and to write on. */
export function Lines(props: LinesProps) {
  // Another page starts afresh, with its own pen.
  return <Page key={props.id} {...props} />
}

function Page({
  ref,
  id,
  body,
  news,
  by,
  fresh,
  openAt,
  onChange,
  onWriting,
  onCanUndo,
  onContents,
}: LinesProps) {
  const writing = useWriting()
  const paper = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const page = useRef<OpenPage>(undefined)
  /** Someone wants to write, and there may be nothing to write on yet. */
  const isAsked = useRef(fresh)
  const [said, setSaid] = useState<Said>()
  /** Where the bar goes, for as long as someone writes. */
  const [frame, setFrame] = useState<Element | null>(null)

  /** A page that is all new has their name under it, and needs no marks. */
  const marks = () =>
    typeof news?.was === 'string'
      ? marksBetween(news.was, body)
      : { marked: [], gone: [] }

  const change = useEffectEvent(onChange)
  const start = useEffectEvent(() => ({ id, body, by, marks: marks() }))
  useLayoutEffect(() => {
    if (!writing) return
    const open = writing.openPage(paper.current!, {
      ...start(),
      mark: mark.current!.firstElementChild!,
      onChange: (now) => change(now),
      onSay: (now) => setSaid((was) => (isSame(was, now) ? was : now)),
    })
    page.current = open
    if (isAsked.current) open.addLine()
    return () => {
      open.close()
      page.current = undefined
    }
  }, [writing])

  const receive = useEffectEvent(() => {
    const isTold = news && news.was !== undefined
    page.current?.received(body, isTold ? (by ?? '') : undefined)
  })
  useLayoutEffect(() => receive(), [body])

  useImperativeHandle(
    ref,
    () => ({
      addLine() {
        if (page.current) return page.current.addLine()
        openKeyboard()
        isAsked.current = true
      },
      undo: () => page.current?.undo(),
      untickAll: () => page.current?.untickAll(),
    }),
    [],
  )

  useEffect(() => {
    if (openAt === undefined) return
    const lines = paper.current!.querySelectorAll('.note-line:not([data-gone])')
    lines[openAt]?.scrollIntoView()
  }, [openAt])

  const tellUndo = useEffectEvent(onCanUndo)
  const canUndo = said?.canUndo ?? false
  useEffect(() => tellUndo(canUndo), [canUndo])

  const tellWriting = useEffectEvent(onWriting)
  useEffect(() => {
    if (!frame) return
    tellWriting(true)
    return () => tellWriting(false)
  }, [frame])
  /** The bar stays for someone who goes on to it with the Tab key. */
  function lookForPen() {
    const at = document.activeElement
    const isHere = at === paper.current || at?.closest('.note-bar')
    setFrame((isHere && paper.current?.closest('.app-frame')) || null)
  }
  const watch = {
    onFocus: lookForPen,
    onBlur: () => void setTimeout(lookForPen),
  }

  return (
    <>
      <span ref={mark} hidden>
        <TickMark />
      </span>
      {writing ? (
        <div key="open" ref={paper} className="note-lines" {...watch} />
      ) : (
        <StillLines
          ref={paper}
          rows={rowsOf(pageOf(body), { ...marks(), by }, false)}
        />
      )}
      {frame &&
        said &&
        createPortal(
          <LineBar
            {...watch}
            said={said}
            onContents={onContents}
            onMark={(kind) => page.current?.toggle(kind)}
            onUndo={() => page.current?.undo()}
            onResize={() => page.current?.showPen()}
          />,
          frame,
        )}
    </>
  )
}

const isSame = (was: Said | undefined, now: Said) =>
  was !== undefined &&
  (Object.keys(now) as (keyof Said)[]).every((key) => was[key] === now[key])
