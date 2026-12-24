import { Link, type LinkProps } from 'react-router-dom'
import type { Row } from '../../lib/notes/contents'
import type { Cut } from '../../lib/notes/search'
import { ignoreSecondTap } from '../../lib/onePress'

/** Words, with the one that was looked for underlined. */
function Words({ parts: [before, found, after] }: { parts: Cut }) {
  return (
    <>
      {before}
      {found && <b>{found}</b>}
      {after}
    </>
  )
}

/** A page in the contents: its day, its name, and the next words on it. */
export function ContentsRow({
  row,
  isOpen,
  link,
}: {
  row: Row
  /** It is the page beside the contents. */
  isOpen: boolean
  link: LinkProps
}) {
  const { id, day, isToday, again, name, under, look } = row
  return (
    <Link
      {...link}
      className="contents-row"
      data-page={id}
      aria-current={isOpen ? 'page' : undefined}
      onClick={ignoreSecondTap}
    >
      <span
        className="contents-day"
        data-today={(isToday && !again) || undefined}
      >
        {again ? (
          <>
            <i aria-hidden="true">”</i>
            <span className="sr-only">The same day</span>
          </>
        ) : (
          day
        )}
      </span>
      <span className="contents-words">
        <span className="contents-name">
          <span>
            <Words parts={name} />
          </span>
        </span>
        {under && (
          <span className="contents-under" data-look={look}>
            <Words parts={under} />
          </span>
        )}
      </span>
    </Link>
  )
}
