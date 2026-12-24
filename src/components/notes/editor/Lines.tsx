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
import { closeKeyboard, openKeyboard } from '../../../lib/keyboard'
import type { News } from '../../../lib/notes/note'
import { TickMark } from '../../EventCheck'
import { useLeaving } from '../useLeaving'
import { usePutAway } from '../usePutAway'
import { useWriting } from './fetchWriting'
import { LineBar } from './LineBar'
import { marksBetween, pageOf, rowsOf, writtenOn } from './rows'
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
  onChange: (body: string) => void
  /** While the pen is on the page, the bar takes the place of the foot. */
  onWriting: (writing: boolean) => void
  onCanUndo: (canUndo: boolean) => void
  /** Out to the contents, from the bar. Left out where they are already in view. */
  onContents?: () => void
}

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
  const [isWriting, setWriting] = useState(false)
  const [foot] = useState(() => {
    const foot = document.createElement('div')
    foot.style.display = 'contents'
    return foot
  })

  /** What was typed before there is anything to write on. */
  function keepTyped() {
    const typed = closeKeyboard()
    if (typed.trim()) onChange(writtenOn(body, typed))
  }
  useLeaving(keepTyped)
  usePutAway(keepTyped)
  const canOnlyRead = writing === null
  const stopTyping = useEffectEvent(keepTyped)
  useEffect(() => {
    if (canOnlyRead) stopTyping()
  }, [canOnlyRead])

  /** A page that is all new has their name under it, and needs no marks. */
  const marks = () =>
    typeof news?.was === 'string'
      ? marksBetween(news.was, body)
      : { marked: [], gone: [] }

  const change = useEffectEvent(onChange)
  const start = useEffectEvent(() => ({ id, body, by, marks: marks() }))
  const told = useEffectEvent(() => ({
    was: news?.was === null ? '' : news?.was,
    by,
  }))
  useLayoutEffect(() => {
    if (!writing) return
    const open = writing.openPage(paper.current!, {
      ...start(),
      mark: mark.current!.firstElementChild!,
      onChange: (now) => change(now),
      onSay: (now) => setSaid((was) => (isSame(was, now) ? was : now)),
      told: () => told(),
    })
    page.current = open
    if (isAsked.current) open.addLine()
    return () => {
      open.close()
      page.current = undefined
    }
  }, [writing])

  useLayoutEffect(() => page.current?.received(body), [body])

  useImperativeHandle(
    ref,
    () => ({
      addLine() {
        if (page.current) return page.current.addLine()
        if (canOnlyRead) return
        const typed = closeKeyboard()
        openKeyboard(typed && typed + '\n')
        isAsked.current = true
      },
      undo: () => page.current?.undo(),
      untickAll: () => page.current?.untickAll(),
    }),
    [canOnlyRead],
  )

  const tellUndo = useEffectEvent(onCanUndo)
  const canUndo = said?.canUndo ?? false
  useEffect(() => tellUndo(canUndo), [canUndo])

  const tellWriting = useEffectEvent(onWriting)
  useEffect(() => {
    if (!isWriting) return
    tellWriting(true)
    return () => tellWriting(false)
  }, [isWriting])
  function lookForPen() {
    const at = document.activeElement
    setWriting(at === paper.current || foot.contains(at))
  }
  const watch = {
    onFocus: lookForPen,
    onBlur: () => void setTimeout(lookForPen),
  }

  // The bar is drawn at the foot, but the Tab key finds it just before the page.
  useLayoutEffect(() => {
    paper.current!.closest('[data-scrolls], .app-scroll')!.before(foot)
    return () => foot.remove()
  }, [foot])

  return (
    <>
      <span ref={mark} hidden>
        <TickMark />
      </span>
      <div className="note-paper">
        {writing ? (
          <div key="open" ref={paper} className="note-lines" {...watch} />
        ) : (
          <StillLines
            ref={paper}
            rows={rowsOf(pageOf(body), { ...marks(), by }, false)}
            canOnlyRead={canOnlyRead}
          />
        )}
      </div>
      {isWriting &&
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
          foot,
        )}
    </>
  )
}

const isSame = (was: Said | undefined, now: Said) =>
  was !== undefined &&
  (Object.keys(now) as (keyof Said)[]).every((key) => was[key] === now[key])
