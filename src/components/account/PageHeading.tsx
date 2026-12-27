import { catchFocus } from '../catchFocus'

/** The heading of a page in the place of another one. It is read out when it comes. */
export function PageHeading({ children }: { children: string }) {
  return (
    <h1 key={children} tabIndex={-1} ref={catchFocus}>
      {children}
    </h1>
  )
}
